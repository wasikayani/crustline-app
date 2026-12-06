// server/controllers/tableController.js
// Q7: GET /api/tables – the restaurant tables (public).
// Each table also gets "inUse: true" if it has an active dine-in order right now,
// so the app can show it as "In use" on the order summary screen.

const Table = require('../models/Table');
const { busyTableIds } = require('./orderController');

async function getTables(req, res) {
  try {
    const [tables, busy] = await Promise.all([Table.find().sort({ number: 1 }), busyTableIds()]);
    res.status(200).json(tables.map((t) => ({ ...t.toObject(), inUse: busy.includes(String(t._id)) })));
  } catch (error) {
    res.status(500).json({ message: 'Could not load tables', error: error.message });
  }
}

module.exports = { getTables };
