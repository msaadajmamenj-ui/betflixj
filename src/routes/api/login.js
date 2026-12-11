'use strict';

/**
 * POST /server/api/login.php  —  was server/api/login.php
 * Body (form-urlencoded): session_id, username
 */
const { field, invalid, ok, serverError } = require('../../lib/http');
const { getIPAddress } = require('../../lib/request');
const { now } = require('../../lib/format');
const messages = require('../../lib/messages');
const { telegramMessage } = require('../../lib/telegram');
const sessions = require('../../lib/session-store');

module.exports = async function login(req, res) {
  try {
    const username = field(req, 'username');
    const sessionId = field(req, 'session_id');

    if (!username) return invalid(res);

    const ip = getIPAddress(req);
    const date = now();

    sessions.addEvent(sessionId, { type: 'login', ip, username });

    await telegramMessage(messages.login({ sessionId, username, ip, date, req }));

    return ok(res, { status: 'success' });
  } catch (err) {
    console.error('[login]', err);
    return serverError(res);
  }
};
