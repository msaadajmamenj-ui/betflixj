'use strict';

const path = require('node:path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

function bool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

function int(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: int(process.env.PORT, 3000),
  host: process.env.HOST || '0.0.0.0',

  // Replaces server/main/config.php
  telegram: {
    token: process.env.TELEGRAM_TOKEN || '',
    chatId: process.env.TELEGRAM_CHAT_ID || '',
    apiBase: (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, ''),
    timeoutMs: int(process.env.TELEGRAM_TIMEOUT_MS, 10000),
    retries: int(process.env.TELEGRAM_RETRIES, 2),
    dryRun: bool(process.env.DRY_RUN, false),
    required: bool(process.env.TELEGRAM_REQUIRED, false)
  },

  // Optional operator panel (POST /server/api/admin/status). Disabled when empty.
  adminToken: process.env.ADMIN_TOKEN || '',

  // Append OS / browser / language / referer block to every notification.
  appendContext: bool(process.env.APPEND_CONTEXT, false),
  logRequests: bool(process.env.LOG_REQUESTS, true),

  // In-memory session bookkeeping used by check.php / reset.php.
  sessionTtlMs: int(process.env.SESSION_TTL_MS, 6 * 60 * 60 * 1000),
  sessionMaxEvents: int(process.env.SESSION_MAX_EVENTS, 50)
};
