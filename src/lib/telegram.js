'use strict';

/**
 * Node port of settings.php::telegram_message().
 * Fire-and-forget: never throws, never blocks the HTTP response longer than
 * the configured timeout (all call sites `await` it, like PHP did).
 */

const config = require('../config');
const { sleep } = require('./format');

let warnedMissing = false;

function isConfigured() {
  return Boolean(config.telegram.token && config.telegram.chatId);
}

function endpoint(token) {
  return `${config.telegram.apiBase}/bot${token}/sendMessage`;
}

function warnMissingOnce() {
  if (warnedMissing) return;
  warnedMissing = true;
  console.warn(
    '[telegram] TELEGRAM_TOKEN / TELEGRAM_CHAT_ID are not set — notifications are skipped. ' +
      'Copy .env.example to .env and fill them in.'
  );
}

async function postOnce(text, chatId, token) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.telegram.timeoutMs);
  try {
    const res = await fetch(endpoint(token), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      }),
      signal: controller.signal
    });

    const body = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = null;
    }

    if (res.ok && parsed && parsed.ok) return { ok: true };

    const retryAfter = parsed && parsed.parameters && parsed.parameters.retry_after;
    const retryable = res.status === 429 || res.status >= 500;
    return {
      ok: false,
      status: res.status,
      description: (parsed && parsed.description) || body.slice(0, 200),
      retryable,
      retryAfterMs: retryAfter ? Number(retryAfter) * 1000 : 0
    };
  } catch (err) {
    return { ok: false, status: 0, description: err.message, retryable: true, retryAfterMs: 0 };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {string} text  HTML-formatted message body.
 * @param {{chatId?: string, token?: string}} [options]
 * @returns {Promise<{ok: boolean, skipped?: boolean, dryRun?: boolean, attempts?: number, description?: string}>}
 */
async function telegramMessage(text, options = {}) {
  const chatId = options.chatId || config.telegram.chatId;
  const token = options.token || config.telegram.token;

  if (config.telegram.dryRun) {
    console.log(`\n[telegram:dry-run] chat_id=${chatId || '(unset)'}\n${text}\n`);
    return { ok: true, dryRun: true, attempts: 1 };
  }

  if (!token || !chatId) {
    warnMissingOnce();
    console.warn(`[telegram] skipped message:\n${text}`);
    return { ok: false, skipped: true, description: 'telegram not configured' };
  }

  const maxAttempts = Math.max(1, config.telegram.retries + 1);
  let last = { ok: false, description: 'unknown error' };

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    last = await postOnce(text, chatId, token);
    if (last.ok) return { ...last, attempts: attempt };
    if (!last.retryable || attempt === maxAttempts) break;
    const backoff = last.retryAfterMs || 400 * attempt;
    await sleep(Math.min(backoff, 5000));
  }

  console.error(`[telegram] delivery failed (${last.status || 'network'}): ${last.description}`);
  return { ...last, attempts: maxAttempts };
}

module.exports = { telegramMessage, isConfigured };
