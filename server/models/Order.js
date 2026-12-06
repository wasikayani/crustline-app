// server/models/Order.js
// A customer's order. It stores the id of the user who placed it, a copy of each
// item (name and price at the time of ordering) and the bill totals.
// Q7: orderNumber (short code shown in the app, e.g. "HS-48213"), item image, and a
//     history of every status change (used by the tracking screen).

const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    image: { type: String, default: '' },
    note: { type: String, default: '' },
  },
  { _id: false },
);

// One entry per status change: { status: 'Preparing', at: <date> }
const historySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true }, // e.g. "HS-48213"
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: {
      type: [orderItemSchema],
      validate: [(items) => items.length > 0, 'An order needs at least one item'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    serviceCharge: { type: Number, default: 0, min: 0 },
    salesTax: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    promoCode: { type: String, default: null },
    type: { type: String, enum: ['Dine-in', 'Pickup', 'Delivery'], required: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', default: null }, // Dine-in only
    pickupTime: { type: String, default: null }, // Pickup / Delivery time
    deliveryAddress: { type: String, default: null, maxlength: 200 }, // Delivery only (A3)
    status: {
      type: String,
      enum: ['Pending', 'Preparing', 'Ready', 'Served', 'Cancelled'],
      default: 'Pending',
    },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true }, // adds createdAt and updatedAt automatically
);

module.exports = mongoose.model('Order', orderSchema);
