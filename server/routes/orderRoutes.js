// server/routes/orderRoutes.js
// Q7: URL map for orders. Paths are relative to '/api/orders'.
// '/my' must come BEFORE any '/:id' route, otherwise "my" would be read as an id.

const express = require('express');
const {
  createOrder,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
  cancelMyOrder,
} = require('../controllers/orderController');
const { protect, managerOnly } = require('../middleware/auth');

const router = express.Router();

// Logged-in users (customers)
router.post('/', protect, createOrder); //                              POST  /api/orders
router.get('/my', protect, getMyOrders); //                             GET   /api/orders/my
router.patch('/:id/cancel', protect, cancelMyOrder); //                 PATCH /api/orders/:id/cancel

// Manager only
router.get('/', protect, managerOnly, getAllOrders); //                 GET   /api/orders
router.patch('/:id/status', protect, managerOnly, updateOrderStatus); // PATCH /api/orders/:id/status

module.exports = router;
