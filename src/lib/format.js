'use strict';

function pad(n) {
  return String(n).padStart(2, '0');
}

/**
 * PHP: date("d/m/Y h:i:sa") with date_default_timezone_set('GMT').
 * Returns e.g. 11/12/2026 01:13:20pm
 */
function now(date = new Date()) {
  const hours24 = date.getUTCHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const suffix = hours24 < 12 ? 'am' : 'pm';
  return (
    `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()} ` +
    `${pad(hours12)}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}${suffix}`
  );
}

/** Values are interpolated inside Telegram `parse_mode: HTML`, so escape them. */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function truncate(value, max = 900) {
  const str = String(value ?? '');
  return str.length > max ? `${str.slice(0, max)}…` : str;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { now, pad, escapeHtml, truncate, sleep };
