'use strict';

/**
 * Operator endpoints (replace "open the PHP session file and flip the status"):
 *
 *   POST /server/api/admin/status   body { session_id, status }
 *        header X-Admin-Token: <ADMIN_TOKEN>
 *   GET  /server/api/admin/sessions  header X-Admin-Token: <ADMIN_TOKEN>
 *
 * status ∈ pending | cc_wrong | redirect | ban
 * Disabled entirely when ADMIN_TOKEN is unset.
 */
const crypto = require('node:crypto');
const config = require('../../config');
const { field, json, serverError } = require('../../lib/http');
const sessions = require('../../lib/session-store');
const { ALLOWED_STATUSES } = require('../../lib/session-store');

function tokenMatches(candidate) {
  const expected = String(config.adminToken || '');
  const given = String(candidate || '');
  if (!expected || !given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function guard(req, res, next) {
  if (!config.adminToken) return json(res, 404, { error: 'Not found' });
  if (!tokenMatches(req.headers['x-admin-token'])) {
    return json(res, 401, { error: 'Unauthorized' });
  }
  next();
}

async function setStatus(req, res) {
  try {
    const sessionId = field(req, 'session_id');
    const status = field(req, 'status');
    if (!sessionId) return json(res, 400, { error: 'session_id is required' });
    if (!ALLOWED_STATUSES.includes(status)) {
      return json(res, 400, { error: `status must be one of: ${ALLOWED_STATUSES.join(', ')}` });
    }
    const record = sessions.setStatus(sessionId, status);
    return json(res, 200, { status: record.status, session_id: sessionId });
  } catch (err) {
    console.error('[admin/status]', err);
    return serverError(res);
  }
}

async function listSessions(req, res) {
  try {
    const list = sessions.all().map((record) => ({
      session_id: record.id,
      status: record.status,
      last_ip: record.lastIp,
      events: record.events.length,
      updated_at: new Date(record.updatedAt).toISOString()
    }));
    return json(res, 200, { count: list.length, sessions: list });
  } catch (err) {
    console.error('[admin/sessions]', err);
    return serverError(res);
  }
}

module.exports = { guard, setStatus, listSessions };
