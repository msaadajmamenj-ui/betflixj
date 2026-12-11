'use strict';

/**
 * GET /server/api/check.php?session_id=XXX  —  polling target of the card modal.
 * The front-end expects one of: pending | cc_wrong | redirect | ban
 * (cc_wrong triggers the "card declined, retry" reset, the other two redirect
 * the visitor away).
 */
const { field, invalid, ok, serverError } = require('../../lib/http');
const { getIPAddress } = require('../../lib/request');
const sessions = require('../../lib/session-store');

module.exports = async function check(req, res) {
  try {
    const sessionId = field(req, 'session_id') || String(req.query.session_id || '').trim();
    if (!sessionId) return invalid(res);

    sessions.touch(sessionId, { ip: getIPAddress(req) });
    return ok(res, { status: sessions.status(sessionId) });
  } catch (err) {
    console.error('[check]', err);
    return serverError(res);
  }
};
