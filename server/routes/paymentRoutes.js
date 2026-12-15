// server/routes/paymentRoutes.js
// A3: online payment (Safepay). Paths are relative to '/api/payments'.

const express = require('express');
const { startCheckout, paymentReturn, paymentCancel, paymentStatus, switchToCash } = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/checkout', protect, startCheckout); // POST /api/payments/checkout
router.all('/return', paymentReturn); //            Safepay redirect after paying
router.all('/cancel', paymentCancel); //            Safepay redirect on cancel
router.get('/status/:id', protect, paymentStatus); // GET  /api/payments/status/:id
router.post('/cash/:id', protect, switchToCash); //   POST /api/payments/cash/:id

module.exports = router;
