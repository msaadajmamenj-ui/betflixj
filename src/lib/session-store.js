'use strict';

/**
 * Session bookkeeping for check.php / reset.php.
 *
 * The PHP kit kept this state in the PHP session (and the front-end polls it
 * once per second while the card modal is open). Node has no shared session
 * storage, so an in-process store with a TTL is used instead. Swap `get/set`
 * for Redis if you run more than one instance.
 */

const config = require('../config');

const ALLOWED_STATUSES = ['pending', 'cc_wrong', 'redirect', 'ban'];

class SessionStore {
  constructor({ ttlMs, maxEvents }) {
    this.ttlMs = ttlMs;
    this.maxEvents = maxEvents;
    this.map = new Map();
    this.timer = setInterval(() => this.sweep(), Math.min(ttlMs, 60_000));
    if (typeof this.timer.unref === 'function') this.timer.unref();
  }

  static normalizeId(id) {
    const value = String(id ?? '').trim();
    return value ? value.slice(0, 64) : '';
  }

  get(id) {
    const key = SessionStore.normalizeId(id);
    if (!key) return null;
    const record = this.map.get(key);
    if (!record) return null;
    if (Date.now() - record.updatedAt > this.ttlMs) {
      this.map.delete(key);
      return null;
    }
    return record;
  }

  touch(id, meta = {}) {
    const key = SessionStore.normalizeId(id);
    if (!key) return null;
    const existing = this.map.get(key);
    const stamp = Date.now();
    const record = existing || {
      id: key,
      status: 'pending',
      createdAt: stamp,
      updatedAt: stamp,
      lastIp: '',
      lastUserAgent: '',
      events: []
    };
    record.updatedAt = stamp;
    if (meta.ip) record.lastIp = meta.ip;
    if (meta.userAgent) record.lastUserAgent = String(meta.userAgent).slice(0, 512);
    this.map.set(key, record);
    return record;
  }

  status(id) {
    const record = this.get(id);
    return record ? record.status : 'pending';
  }

  setStatus(id, status) {
    if (!ALLOWED_STATUSES.includes(status)) {
      throw new Error(`Unsupported status: ${status}. Allowed: ${ALLOWED_STATUSES.join(', ')}`);
    }
    const record = this.touch(id);
    if (!record) return null;
    record.status = status;
    record.updatedAt = Date.now();
    return record;
  }

  /** reset.php — clear `cc_wrong` and put the session back to `pending`. */
  reset(id) {
    return this.setStatus(id, 'pending');
  }

  addEvent(id, event) {
    const record = this.touch(id);
    if (!record) return null;
    record.events.push({ at: new Date().toISOString(), ...event });
    if (record.events.length > this.maxEvents) {
      record.events.splice(0, record.events.length - this.maxEvents);
    }
    return record;
  }

  all() {
    return [...this.map.values()];
  }

  sweep() {
    const stamp = Date.now();
    for (const [key, record] of this.map) {
      if (stamp - record.updatedAt > this.ttlMs) this.map.delete(key);
    }
  }

  stop() {
    clearInterval(this.timer);
  }
}

module.exports = new SessionStore({
  ttlMs: config.sessionTtlMs,
  maxEvents: config.sessionMaxEvents
});
module.exports.SessionStore = SessionStore;
module.exports.ALLOWED_STATUSES = ALLOWED_STATUSES;
