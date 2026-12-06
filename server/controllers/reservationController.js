// server/controllers/reservationController.js
// Q7: table bookings.
//
//   POST  /api/reservations                 customer books a table          (protect)
//   GET   /api/reservations/my              the logged-in user's bookings   (protect)
//   GET   /api/reservations/booked?date=    which tables are taken that day (protect)
//   PATCH /api/reservations/:id/cancel      customer cancels own booking    (protect)
//   GET   /api/reservations                 all bookings                    (protect + managerOnly)
//   PATCH /api/reservations/:id             accept / decline  { status }    (protect + managerOnly)

const mongoose = require('mongoose');
const Reservation = require('../models/Reservation');
const Table = require('../models/Table');

// A table is "taken" by bookings that are still Pending or Confirmed
const ACTIVE = ['Pending', 'Confirmed'];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const withDetails = (query) => query.populate('table', 'number seats area').populate('user', 'name email');

// "2026-10-25" + "19:00" -> Date (server's local time, same Wi-Fi / time zone as the app)
function slotDate(date, time) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

// POST /api/reservations   body: { table, date, time, partySize, name, phone, note }
async function createReservation(req, res) {
  try {
    const { table, date, time, partySize, name, phone, note } = req.body;

    if (!isValidId(table)) return res.status(400).json({ message: 'Please choose a valid table' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^\d{2}:00$/.test(time || '')) {
      return res.status(400).json({ message: 'Date must be YYYY-MM-DD and time a full hour like 19:00' });
    }
    if (slotDate(date, time) <= new Date()) {
      return res.status(400).json({ message: 'You cannot book a time in the past' });
    }

    const found = await Table.findById(table);
    if (!found) return res.status(404).json({ message: 'Table not found' });

    // Rule 1: the table must have enough seats
    if (Number(partySize) > found.seats) {
      return res
        .status(400)
        .json({ message: `Table ${found.number} has only ${found.seats} seats` });
    }

    // Rule 2: the table must be free at that date and time.
    // The app also checks this, but two customers could choose the same table at the
    // same moment – the SERVER is the one place that knows all bookings, so it decides.
    const clash = await Reservation.findOne({ table, date, time, status: { $in: ACTIVE } });
    if (clash) {
      return res
        .status(409) // 409 Conflict
        .json({ message: `Sorry, table ${found.number} is already booked on ${date} at ${time}` });
    }

    const reservation = await Reservation.create({
      user: req.user._id, // from the token
      table,
      date,
      time,
      partySize,
      name,
      phone,
      note,
      status: 'Pending', // the manager accepts or declines it
    });
    res.status(201).json(await withDetails(Reservation.findById(reservation._id)));
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(error.errors).map((e) => e.message).join(', ') });
    }
    res.status(500).json({ message: 'Could not save the booking', error: error.message });
  }
}

// GET /api/reservations/my – soonest first
async function getMyReservations(req, res) {
  try {
    const list = await withDetails(Reservation.find({ user: req.user._id }).sort({ date: 1, time: 1 }));
    res.status(200).json(list);
  } catch (error) {
    res.status(500).json({ message: 'Could not load your bookings', error: error.message });
  }
}

// GET /api/reservations/booked?date=2026-10-25
// Only table + time (no names or phone numbers), so customers can see which slots are full.
async function getBookedSlots(req, res) {
  try {
    const { date } = req.query;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      return res.status(400).json({ message: 'Add ?date=YYYY-MM-DD' });
    }
    const list = await Reservation.find({ date, status: { $in: ACTIVE } }).select('table time');
    res.status(200).json(list.map((r) => ({ table: r.table, time: r.time })));
  } catch (error) {
    res.status(500).json({ message: 'Could not load availability', error: error.message });
  }
}

// GET /api/reservations – manager (optional ?status=Pending)
async function getAllReservations(req, res) {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const list = await withDetails(Reservation.find(filter).sort({ date: 1, time: 1 }));
    res.status(200).json(list);
  } catch (error) {
    res.status(500).json({ message: 'Could not load bookings', error: error.message });
  }
}

// PATCH /api/reservations/:id   body: { status: 'Confirmed' | 'Declined' }
async function updateReservationStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid reservation id' });
    if (!['Confirmed', 'Declined'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Confirmed (accept) or Declined' });
    }
    const reservation = await Reservation.findById(id);
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });
    if (reservation.status !== 'Pending') {
      return res.status(400).json({ message: `Booking is already ${reservation.status}` });
    }
    reservation.status = status;
    await reservation.save();
    res.status(200).json(await withDetails(Reservation.findById(id)));
  } catch (error) {
    res.status(500).json({ message: 'Could not update the booking', error: error.message });
  }
}

// PATCH /api/reservations/:id/cancel – customer cancels their own booking
async function cancelMyReservation(req, res) {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid reservation id' });
    const reservation = await Reservation.findById(id);
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });
    if (String(reservation.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only cancel your own bookings' });
    }
    if (!ACTIVE.includes(reservation.status)) {
      return res.status(400).json({ message: `Booking is already ${reservation.status}` });
    }
    reservation.status = 'Cancelled';
    await reservation.save();
    res.status(200).json(await withDetails(Reservation.findById(id)));
  } catch (error) {
    res.status(500).json({ message: 'Could not cancel the booking', error: error.message });
  }
}

module.exports = {
  createReservation,
  getMyReservations,
  getBookedSlots,
  getAllReservations,
  updateReservationStatus,
  cancelMyReservation,
};
