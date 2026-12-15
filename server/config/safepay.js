// server/config/safepay.js
// A3: online payment through Safepay (sandbox = test mode, no real money).
// The keys come from the server's environment (Render), never from the app or the website.
// The client is created on first use, so the server still starts when the keys are not set
// (then only online payment is unavailable).

const { Safepay } = require('@sfpy/node-sdk');

let client = null;

function getSafepay() {
  if (!process.env.SAFEPAY_API_KEY || !process.env.SAFEPAY_SECRET_KEY) {
    throw new Error('Online payment is not set up on the server');
  }
  if (!client) {
    client = new Safepay({
      environment: process.env.SAFEPAY_ENV || 'sandbox',
      apiKey: process.env.SAFEPAY_API_KEY,
      v1Secret: process.env.SAFEPAY_SECRET_KEY,
      // only used for webhooks, which we do not use yet; the SDK needs a value
      webhookSecret: process.env.SAFEPAY_WEBHOOK_SECRET || 'not-used',
    });
  }
  return client;
}

const SAFEPAY_HOST =
  (process.env.SAFEPAY_ENV || 'sandbox') === 'production' ? 'https://api.getsafepay.com' : 'https://sandbox.api.getsafepay.com';

// Ask Safepay how a payment (tracker) stands. Returns the tracker state, e.g. 'TRACKER_ENDED' when paid.
async function trackerState(tracker) {
  const keys = [process.env.SAFEPAY_SECRET_KEY, process.env.SAFEPAY_API_KEY].filter(Boolean);
  let last = null;
  for (const key of keys) {
    const res = await fetch(`${SAFEPAY_HOST}/reporter/api/v1/payments/${encodeURIComponent(tracker)}`, {
      headers: { 'X-SFPY-MERCHANT-SECRET': key },
    });
    const body = await res.json().catch(() => ({}));
    const d = body.data || body;
    const state = (d.tracker && d.tracker.state) || d.state || null;
    if (res.ok && state) return state;
    last = `HTTP ${res.status}`;
  }
  throw new Error(`Safepay status check failed (${last})`);
}

module.exports = { getSafepay, trackerState };
