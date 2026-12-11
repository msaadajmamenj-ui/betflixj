'use strict';

/** Small response helpers so every handler answers the same way. */

function json(res, status, payload) {
  res.status(status).type('application/json; charset=utf-8').send(JSON.stringify(payload));
}

function ok(res, payload = { status: 'success' }) {
  json(res, 200, payload);
}

/** Mirrors the PHP `throw new Exception('Invalid credentials')` branch. */
function invalid(res, message = 'Invalid credentials') {
  json(res, 400, { error: message });
}

function methodNotAllowed(res) {
  res.status(405).type('text/plain; charset=utf-8').send('Method not allowed');
}

function serverError(res, message = 'Internal server error') {
  json(res, 500, { error: message });
}

/** PHP: isset($_POST[$k]) ? trim($_POST[$k]) : '' */
function field(req, name, fallback = '') {
  const bag = req.body && typeof req.body === 'object' ? req.body : {};
  const value = bag[name];
  if (value === undefined || value === null) return fallback;
  if (Array.isArray(value)) return String(value[0] ?? fallback).trim();
  return String(value).trim();
}

module.exports = { json, ok, invalid, methodNotAllowed, serverError, field };
