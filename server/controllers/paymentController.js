// server/controllers/paymentController.js
// A3: online payment with Safepay.
//
//   POST /api/payments/checkout   create a Safepay payment for an order, return its checkout link (protect)
//   ALL  /api/payments/return     Safepay sends the customer back here after paying
//   ALL  /api/payments/cancel     Safepay sends the customer back here if they cancel
//
//   GET  /api/payments/status/:id refresh one order's payment status from Safepay (protect)
//   POST /api/payments/cash/:id   customer gives up on paying online and pays cash instead (protect)
//
// Flow: app/website places the order (paymentMethod 'Online') -> asks for a checkout link ->
// customer pays on Safepay's page -> Safepay sends them back to /return with the tracker ->
// we ask Safepay whether that tracker was paid (to our account, for the right amount) and mark the order Paid.
// The app does not come back through /return, so order lists also ask Safepay (syncPayments).

const mongoose = require('mongoose');
const Order = require('../models/Order');
const { getSafepay, trackerInfo } = require('../config/safepay');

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
      source: 'hosted',
      redirectUrl: `${API_URL}/api/payments/return?order=${order._id}`,
      cancelUrl: `${API_URL}/api/payments/cancel?order=${order._id}`,
    });
    res.status(200).json({ url });
  } catch (error) {
    res.status(500).json({ message: 'Could not start the payment', error: error.message });
  }
}

// Is this order paid on Safepay? Asks Safepay itself, so a fake link cannot mark it paid.
// The payment must be finished, made to our Safepay account, and for the order's total.
async function confirmPaid(order) {
  if (!order || !order.paymentTracker) return false;
  const info = await trackerInfo(order.paymentTracker);
  return (
    info.state === 'TRACKER_ENDED' &&
    info.client === process.env.SAFEPAY_API_KEY &&
    Math.abs(Number(info.amount) - Number(order.total)) < 0.01
  );
}

// Update Online orders that are still waiting (used by the order lists). Never throws.
async function syncPayments(orders) {
  const waiting = orders
    .filter((o) => o.paymentMethod === 'Online' && o.paymentStatus !== 'Paid' && o.paymentTracker && o.status !== 'Cancelled')
    .slice(0, 5);
  await Promise.all(
    waiting.map(async (o) => {
      try {
        if (await confirmPaid(o)) {
          await Order.updateOne({ _id: o._id }, { paymentStatus: 'Paid' });
          o.paymentStatus = 'Paid';
        }
      } catch (error) {
        // Safepay not reachable: keep the current status
      }
    }),
  );
  return orders;
}

// Safepay sends the customer back here after paying
async function paymentReturn(req, res) {
  const data = { ...req.query, ...(req.body || {}) };
  let ok = false;
  try {
    const order = mongoose.Types.ObjectId.isValid(data.order) ? await Order.findById(data.order) : null;
    if (order && data.tracker && data.tracker !== order.paymentTracker) throw new Error('Tracker does not match');
    ok = order ? order.paymentStatus === 'Paid' || (await confirmPaid(order)) : false;
    if (order && ok && order.paymentStatus !== 'Paid') {
      order.paymentStatus = 'Paid';
      await order.save();
    }
  } catch (error) {
    ok = false;
  }
  res.redirect(`${SITE_URL}/track.html?id=${encodeURIComponent(data.order || '')}&payment=${ok ? 'success' : 'failed'}`);
}

// The order owner (or a manager) may look at it
async function findOwnOrder(req, res) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    res.status(400).json({ message: 'Invalid order id' });
    return null;
  }
  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404).json({ message: 'Order not found' });
    return null;
  }
  if (String(order.user) !== String(req.user._id) && req.user.role !== 'manager') {
    res.status(403).json({ message: 'Not your order' });
    return null;
  }
  return order;
}

// GET /api/payments/status/:id   refresh the payment status from Safepay
async function paymentStatus(req, res) {
  try {
    const order = await findOwnOrder(req, res);
    if (!order) return;
    if (order.paymentMethod === 'Online' && order.paymentStatus !== 'Paid' && (await confirmPaid(order))) {
      order.paymentStatus = 'Paid';
      await order.save();
    }
    res.status(200).json({ paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus });
  } catch (error) {
    res.status(500).json({ message: 'Could not check the payment', error: error.message });
  }
}

// POST /api/payments/cash/:id   online payment did not go through -> pay cash on delivery / at the counter
async function switchToCash(req, res) {
  try {
    const order = await findOwnOrder(req, res);
    if (!order) return;
    if (order.paymentMethod !== 'Online') return res.status(400).json({ message: 'This order is already paid in cash' });
    if (order.status === 'Cancelled') return res.status(400).json({ message: 'This order was cancelled' });
    // last check, so a payment that just went through is not lost
    if (order.paymentStatus === 'Paid' || (await confirmPaid(order).catch(() => false))) {
      order.paymentStatus = 'Paid';
      await order.save();
      return res.status(400).json({ message: 'This order is already paid online' });
    }
    order.paymentMethod = 'Cash';
    order.paymentStatus = 'Unpaid';
    order.paymentTracker = null;
    await order.save();
    res.status(200).json({ paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus });
  } catch (error) {
    res.status(500).json({ message: 'Could not change the payment', error: error.message });
  }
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

module.exports = { startCheckout, paymentReturn, paymentCancel, paymentStatus, switchToCash, syncPayments };
