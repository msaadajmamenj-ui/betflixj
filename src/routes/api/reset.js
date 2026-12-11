'use strict';

/**
 * POST /server/api/reset.php  —  sent by the front-end as multipart/form-data
 * right after a `cc_wrong` status; puts the session back to `pending`.
 * Body: session_id
 */
const { field, invalid, ok, serverError } = require('../../lib/http');
const { getIPAddress } = require('../../lib/request');
const sessions = require('../../lib/session-store');

module.exports = async function reset(req, res) {
  try {
    const sessionId = field(req, 'session_id');
    if (!sessionId) return invalid(res);

    const record = sessions.reset(sessionId);
    sessions.addEvent(sessionId, { type: 'reset', ip: getIPAddress(req) });

    return ok(res, { status: record ? record.status : 'pending' });
  } catch (err) {
    console.error('[reset]', err);
    return serverError(res);
  }
};
