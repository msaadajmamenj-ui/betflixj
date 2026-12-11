'use strict';

/**
 * POST /server/api/resend.php  —  was server/api/resend.php
 * Body (form-urlencoded): session_id
 */
const { field, invalid, ok, serverError } = require('../../lib/http');
const { getIPAddress } = require('../../lib/request');
const { now } = require('../../lib/format');
const messages = require('../../lib/messages');
const { telegramMessage } = require('../../lib/telegram');
const sessions = require('../../lib/session-store');

module.exports = async function resend(req, res) {
  try {
    const sessionId = field(req, 'session_id');

    if (!sessionId) return invalid(res);

    const ip = getIPAddress(req);
    const date = now();

    sessions.addEvent(sessionId, { type: 'resend', ip });

    await telegramMessage(messages.resend({ sessionId, ip, date, req }));

    return ok(res, { status: 'success' });
  } catch (err) {
    console.error('[resend]', err);
    return serverError(res);
  }
};
