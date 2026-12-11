'use strict';

/**
 * Vercel serverless entry point.
 *
 * Vercel's Node runtime accepts an exported request handler; an Express app is
 * one (`(req, res) => …`). `vercel.json` rewrites every path here so the same
 * routes, static files and SPA fallback behave exactly like `node server.js`.
 *
 * Do not call app.listen() in this file.
 */

module.exports = require('../server').app;
