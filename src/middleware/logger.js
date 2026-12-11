'use strict';

const { getIPAddress } = require('../lib/request');

/** One line per request: method, path, status, duration, client IP. */
module.exports = function logger(req, res, next) {
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    console.log(
      `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ` +
        `${ms.toFixed(1)}ms ip=${getIPAddress(req)}`
    );
  });
  next();
};
