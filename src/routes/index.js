'use strict';

/**
 * API router — mounted at /server/api, so every URL the React bundle calls
 * (./server/api/login.php, ...) keeps working unchanged.
 */

const express = require('express');
const multer = require('multer');

const { onlyPost, onlyGet } = require('../middleware/method');
const { json } = require('../lib/http');

const login = require('./api/login');
const password = require('./api/password');
const otp = require('./api/otp');
const payment = require('./api/payment');
const billing = require('./api/billing');
const resend = require('./api/resend');
const check = require('./api/check');
const reset = require('./api/reset');
const admin = require('./api/admin');

const router = express.Router();

// --- body parsers: PHP read $_POST, so accept urlencoded, JSON and multipart ---
router.use(express.urlencoded({ extended: false, limit: '64kb' }));
router.use(express.json({ limit: '64kb', type: ['application/json', 'text/plain'] }));

const multipart = multer({
  limits: { fieldSize: 64 * 1024, files: 1, fileSize: 64 * 1024 }
}).none();

router.use((req, res, next) => {
  if (!req.is('multipart/form-data')) return next();
  multipart(req, res, (err) => {
    if (err) return json(res, 400, { error: 'Invalid multipart payload' });
    next();
  });
});

// --- one guard per endpoint so a wrong verb returns 405 like the PHP files ---
router.all('/login.php', onlyPost);
router.all('/password.php', onlyPost);
router.all('/otp.php', onlyPost);
router.all('/payment.php', onlyPost);
router.all('/billing.php', onlyPost);
router.all('/resend.php', onlyPost);
router.all('/reset.php', onlyPost);
router.all('/check.php', onlyGet);

router.post('/login.php', login);
router.post('/password.php', password);
router.post('/otp.php', otp);
router.post('/payment.php', payment);
router.post('/billing.php', billing);
router.post('/resend.php', resend);
router.post('/reset.php', reset);
router.get('/check.php', check);

// --- operator panel ---
router.post('/admin/status', admin.guard, admin.setStatus);
router.get('/admin/sessions', admin.guard, admin.listSessions);

module.exports = router;
