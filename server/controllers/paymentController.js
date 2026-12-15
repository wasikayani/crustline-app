// server/controllers/paymentController.js
// A3: online payment with Safepay.
//
//   POST /api/payments/checkout   create a Safepay payment for an order, return its checkout link (protect)
//   ALL  /api/payments/return     Safepay sends the customer back here after paying
//   ALL  /api/payments/cancel     Safepay sends the customer back here if they cancel
//
// Flow: app/website places the order (paymentMethod 'Online') -> asks for a checkout link ->
// customer pays on Safepay's page -> Safepay returns to /return with a signed tracker ->
// we check the signature with our secret key and mark the order Paid.

const mongoose = require('mongoose');
const Order = require('../models/Order');
const { getSafepay } = require('../config/safepay');

const API_URL = process.env.API_URL || 'https://crustline-api.onrender.com';
const SITE_URL = process.env.SITE_URL || 'https://teeztech.com/crustline';

// POST /api/payments/checkout   body: { orderId }
async function startCheckout(req, res) {
  try {
    const { orderId } = req.body;
    if (!mongoose.Types.ObjectId.isValid(orderId)) return res.status(400).json({ message: 'Invalid order id' });

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (String(order.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only pay for your own orders' });
    }
    if (order.paymentMethod !== 'Online') return res.status(400).json({ message: 'This order is paid in cash' });
    if (order.paymentStatus === 'Paid') return res.status(400).json({ message: 'This order is already paid' });
    if (order.status === 'Cancelled') return res.status(400).json({ message: 'This order was cancelled' });

    const safepay = getSafepay();
    // Safepay creates a payment and gives back a token (the "tracker")
    const { token } = await safepay.payments.create({ amount: order.total, currency: order.currency || 'PKR' });
    order.paymentTracker = token;
    await order.save();

    const url = safepay.checkout.create({
      token,
      orderId: String(order._id),
      source: 'custom',
      redirectUrl: `${API_URL}/api/payments/return?order=${order._id}`,
      cancelUrl: `${API_URL}/api/payments/cancel?order=${order._id}`,
    });
    res.status(200).json({ url });
  } catch (error) {
    res.status(500).json({ message: 'Could not start the payment', error: error.message });
  }
}

// Safepay posts { tracker, sig, ... } here after a successful payment
async function paymentReturn(req, res) {
  const data = { ...req.query, ...(req.body || {}) };
  let ok = false;
  try {
    const order = mongoose.Types.ObjectId.isValid(data.order) ? await Order.findById(data.order) : null;
    // the signature can only be made with our secret key, so a fake "paid" link fails here
    ok = Boolean(
      order &&
        data.tracker &&
        data.sig &&
        data.tracker === order.paymentTracker &&
        getSafepay().verify.signature({ body: { tracker: data.tracker, sig: data.sig } }),
    );
    if (order && order.paymentStatus !== 'Paid') {
      order.paymentStatus = ok ? 'Paid' : 'Failed';
      await order.save();
    }
  } catch (error) {
    ok = false;
  }
  res.redirect(`${SITE_URL}/track.html?id=${encodeURIComponent(data.order || '')}&payment=${ok ? 'success' : 'failed'}`);
}

// The customer pressed Cancel on Safepay's page
async function paymentCancel(req, res) {
  try {
    if (mongoose.Types.ObjectId.isValid(req.query.order)) {
      await Order.updateOne({ _id: req.query.order, paymentStatus: { $ne: 'Paid' } }, { paymentStatus: 'Failed' });
    }
  } catch (error) {
    // nothing to do; the customer still goes back to the site
  }
  res.redirect(`${SITE_URL}/track.html?id=${encodeURIComponent(req.query.order || '')}&payment=cancelled`);
}

module.exports = { startCheckout, paymentReturn, paymentCancel };
