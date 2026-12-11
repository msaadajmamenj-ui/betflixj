'use strict';

const path = require('node:path');
const fs = require('node:fs');
const express = require('express');

const config = require('./src/config');
const apiRouter = require('./src/routes');
const cors = require('./src/middleware/cors');
const logger = require('./src/middleware/logger');

const app = express();
const publicDir = path.join(__dirname, 'public');

app.disable('x-powered-by');
app.set('trust proxy', true);
app.set('etag', 'strong');

if (config.logRequests) app.use(logger);
app.use(cors);

// Health probe for the deploy script / uptime monitor.
app.get('/healthz', (req, res) => {
  res.json({ ok: true, uptime: Math.round(process.uptime()), env: config.env });
});

// API first so /server/api never falls through to the static handler.
app.use('/server/api', apiRouter);

// Static front-end build (index.html, assets/, fonts/, svg/png/ico, config.json).
app.use(
  express.static(publicDir, {
    index: 'index.html',
    fallthrough: true,
    maxAge: 0,
    setHeaders(res, filePath) {
      if (/\.(woff2?|svg|png|ico)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }
  })
);

// The bundle uses a hash router, so deep links never hit the server — this is
// only a safety net for /password, /billing, /payment requested directly.
// Everything else stays a 404 so source files are never mistaken for routes.
const SPA_ROUTES = new Set(['/', '/index.html', '/password', '/billing', '/payment']);

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/server/')) return next();
  if (!SPA_ROUTES.has(req.path.replace(/\/+$/, '') || '/')) return next();
  res.sendFile(path.join(publicDir, 'index.html'), (err) => {
    if (err) next(err);
  });
});

// Unknown API route -> JSON instead of Express' HTML 404 page.
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[error]', err && err.stack ? err.stack : err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Internal server error' });
});

function start() {
  if (!fs.existsSync(path.join(publicDir, 'index.html'))) {
    console.warn('[warn] public/index.html is missing — copy the front-end build into public/.');
  }
  if (!config.telegram.token || !config.telegram.chatId) {
    console.warn(
      '[warn] Telegram credentials are not configured. Copy .env.example to .env and set ' +
        'TELEGRAM_TOKEN / TELEGRAM_CHAT_ID (or run with DRY_RUN=true to log messages instead).'
    );
  }

  const server = app.listen(config.port, config.host, () => {
    console.log(`netflix-node listening on http://${config.host}:${config.port}`);
    console.log(`  front-end : http://127.0.0.1:${config.port}/`);
    console.log(`  api base  : http://127.0.0.1:${config.port}/server/api`);
    console.log(`  dry run   : ${config.telegram.dryRun}`);
  });

  const shutdown = (signal) => {
    console.log(`\n${signal} received — closing server`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) start();

module.exports = { app, start };
