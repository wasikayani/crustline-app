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

// Ask Safepay how a payment (tracker) stands: { state, amount, client }.
// state is 'TRACKER_ENDED' once the customer has paid.
async function trackerInfo(tracker) {
  const res = await fetch(`${SAFEPAY_HOST}/order/v1/${encodeURIComponent(tracker)}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.data) throw new Error(`Safepay status check failed (HTTP ${res.status})`);
  const { state, amount, client } = body.data;
  return { state, amount, client };
}

module.exports = { getSafepay, trackerInfo };
