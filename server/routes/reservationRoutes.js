// server/routes/reservationRoutes.js
// Q7: URL map for table bookings. Paths are relative to '/api/reservations'.
// '/my' and '/booked' come BEFORE '/:id' so they are not read as ids.

const express = require('express');
const {
  createReservation,
  getMyReservations,
  getBookedSlots,
  getAllReservations,
  updateReservationStatus,
  cancelMyReservation,
} = require('../controllers/reservationController');
const { protect, managerOnly } = require('../middleware/auth');

const router = express.Router();

// Logged-in users (customers)
router.post('/', protect, createReservation); //                      POST  /api/reservations
router.get('/my', protect, getMyReservations); //                     GET   /api/reservations/my
router.get('/booked', protect, getBookedSlots); //                    GET   /api/reservations/booked?date=
router.patch('/:id/cancel', protect, cancelMyReservation); //         PATCH /api/reservations/:id/cancel

// Manager only
router.get('/', protect, managerOnly, getAllReservations); //         GET   /api/reservations
router.patch('/:id', protect, managerOnly, updateReservationStatus); // PATCH /api/reservations/:id

module.exports = router;
