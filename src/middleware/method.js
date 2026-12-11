'use strict';

const { methodNotAllowed } = require('../lib/http');

/**
 * PHP parity: every endpoint starts with
 *   if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo "Method not allowed"; exit; }
 */
function onlyPost(req, res, next) {
  if (req.method !== 'POST') return methodNotAllowed(res);
  next();
}

function onlyGet(req, res, next) {
  if (req.method !== 'GET') return methodNotAllowed(res);
  next();
}

module.exports = { onlyPost, onlyGet };
