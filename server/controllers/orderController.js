// server/controllers/orderController.js
// Q7: placing and managing orders.
//
//   POST  /api/orders              customer places an order          (protect)
//   GET   /api/orders/my           the logged-in user's orders       (protect)
//   PATCH /api/orders/:id/cancel   customer cancels own Pending order (protect)
//   GET   /api/orders              all orders                        (protect + managerOnly)
//   PATCH /api/orders/:id/status   move an order forward / cancel    (protect + managerOnly)

const mongoose = require('mongoose');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const Table = require('../models/Table');
const User = require('../models/User');

// Same numbers as the app (src/utils/orderTotals.js and src/reducers/cartReducer.js)
const SERVICE_CHARGE_RATE = 0; // A3: US pizzerias do not add a service charge
const SALES_TAX_RATE = 0.0675; // A3: example US sales tax (6.75%)
const PROMO_CODES = { WELCOME10: 10, FEAST20: 20 }; // code -> discount percent
const round2 = (n) => Math.round(n * 100) / 100; // dollars and cents
const POINTS_PER_DOLLAR = 1; // A3 loyalty: 1 point for every whole dollar of a served order

// Order life cycle: Pending -> Preparing -> Ready -> Served   (Cancelled only from Pending)
const STATUS_FLOW = ['Pending', 'Preparing', 'Ready', 'Served'];
const FINAL_STATUSES = ['Served', 'Cancelled'];

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Short readable code like "CL-48213" (the long MongoDB _id is not nice to read)
async function createOrderNumber() {
  for (let i = 0; i < 5; i += 1) {
    const code = `CL-${Math.floor(10000 + Math.random() * 90000)}`;
    // eslint-disable-next-line no-await-in-loop
    if (!(await Order.exists({ orderNumber: code }))) return code;
  }
  return `CL-${Date.now()}`; // practically never needed
}

// Fills in the user's name and the table number so the app can show them
const withDetails = (query) => query.populate('user', 'name email').populate('table', 'number seats area');

// Tables that are busy right now = they have an active (not finished) dine-in order
async function busyTableIds() {
  const active = await Order.find({ type: 'Dine-in', status: { $nin: FINAL_STATUSES } }).select('table');
  return active.map((o) => String(o.table));
}

// ---------------------------------------------------------------------------
// POST /api/orders
// body: { items: [{ menuItem, quantity, note }], type, table, pickupTime, promoCode }
// ---------------------------------------------------------------------------
async function createOrder(req, res) {
  try {
    const { items, type, table, pickupTime, promoCode, deliveryAddress } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'An order needs at least one item' });
    }
    if (!['Dine-in', 'Pickup', 'Delivery'].includes(type)) {
      return res.status(400).json({ message: 'Type must be Pickup, Delivery or Dine-in' });
    }

    // WHY the server calculates the total itself:
    // The app could be changed (or a request could be sent from Postman) with a
    // fake price like "price": 1. So we NEVER trust prices or totals sent by the
    // app. We only take the dish ids and quantities, read the REAL prices from
    // the database, and calculate the bill here. For the same reason, dishes that
    // the manager switched off (isAvailable: false) are rejected.
    const ids = items.map((i) => i.menuItem);
    if (!ids.every(isValidId)) return res.status(400).json({ message: 'Invalid menu item id' });

    const dishes = await MenuItem.find({ _id: { $in: ids } });
    const orderItems = [];
    for (const item of items) {
      const dish = dishes.find((d) => String(d._id) === String(item.menuItem));
      if (!dish) return res.status(400).json({ message: 'A dish in your cart no longer exists' });
      if (!dish.isAvailable) {
        return res.status(400).json({ message: `${dish.name} is not available right now` });
      }
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return res.status(400).json({ message: `Invalid quantity for ${dish.name}` });
      }
      orderItems.push({
        menuItem: dish._id,
        name: dish.name,
        price: dish.price, // price from the DATABASE, not from the app
        quantity,
        note: (item.note || '').trim(),
        image: dish.image,
      });
    }

    // Promo code (optional)
    let discountPercent = 0;
    let code = null;
    if (promoCode) {
      code = String(promoCode).trim().toUpperCase();
      if (!PROMO_CODES[code]) return res.status(400).json({ message: 'Invalid promo code' });
      discountPercent = PROMO_CODES[code];
    }

    // Dine-in needs a free table; Pickup and Delivery need a time; Delivery also needs an address
    let tableId = null;
    if (type === 'Dine-in') {
      if (!isValidId(table)) return res.status(400).json({ message: 'Please choose a valid table' });
      const found = await Table.findById(table);
      if (!found) return res.status(404).json({ message: 'Table not found' });
      if ((await busyTableIds()).includes(String(found._id))) {
        return res.status(409).json({ message: `Table ${found.number} is in use, please choose another` });
      }
      tableId = found._id;
    } else if (!/^\d{2}:\d{2}$/.test(pickupTime || '')) {
      return res.status(400).json({ message: 'Please choose a time' });
    }
    const address = typeof deliveryAddress === 'string' ? deliveryAddress.trim() : '';
    if (type === 'Delivery' && address.length < 5) {
      return res.status(400).json({ message: 'Please enter your delivery address' });
    }

    // Bill (rounded to whole rupees). Same order as the app:
    // subtotal -> discount -> service charge + tax on the amount after discount
    const subtotal = round2(orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0));
    const discount = round2((subtotal * discountPercent) / 100);
    const afterDiscount = round2(subtotal - discount);
    const serviceCharge = round2(afterDiscount * SERVICE_CHARGE_RATE);
    const salesTax = round2(afterDiscount * SALES_TAX_RATE);
    const total = round2(afterDiscount + serviceCharge + salesTax);

    const order = await Order.create({
      orderNumber: await createOrderNumber(),
      user: req.user._id, // from the token (protect), never from the body
      items: orderItems,
      subtotal,
      discount,
      serviceCharge,
      salesTax,
      total,
      promoCode: code,
      type,
      table: tableId,
      pickupTime: type === 'Dine-in' ? null : pickupTime,
      deliveryAddress: type === 'Delivery' ? address : null,
      status: 'Pending',
      history: [{ status: 'Pending', at: new Date() }],
    });

    res.status(201).json(await withDetails(Order.findById(order._id)));
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(error.errors).map((e) => e.message).join(', ') });
    }
    res.status(500).json({ message: 'Could not place the order', error: error.message });
  }
}

// GET /api/orders/my – newest first
async function getMyOrders(req, res) {
  try {
    const orders = await withDetails(Order.find({ user: req.user._id }).sort({ createdAt: -1 }));
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Could not load your orders', error: error.message });
  }
}

// GET /api/orders – manager sees everyone's orders (optional ?status=Pending)
async function getAllOrders(req, res) {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const orders = await withDetails(Order.find(filter).sort({ createdAt: -1 }));
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Could not load orders', error: error.message });
  }
}

// PATCH /api/orders/:id/status   body: { status }
async function updateOrderStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid order id' });
    if (![...STATUS_FLOW, 'Cancelled'].includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${STATUS_FLOW.join(', ')}, Cancelled` });
    }

    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    // Rules of the order life cycle
    if (FINAL_STATUSES.includes(order.status)) {
      return res.status(400).json({ message: `Order is already ${order.status} and cannot change` });
    }
    if (status === 'Cancelled') {
      if (order.status !== 'Pending') {
        return res.status(400).json({ message: 'Only Pending orders can be cancelled' });
      }
    } else if (STATUS_FLOW.indexOf(status) <= STATUS_FLOW.indexOf(order.status)) {
      return res
        .status(400)
        .json({ message: `Status can only move forward (it is ${order.status} now)` });
    }

    order.status = status;
    order.history.push({ status, at: new Date() });
    await order.save();

    // A3 loyalty: a served order earns points for the customer (Served can never change again)
    if (status === 'Served') {
      await User.findByIdAndUpdate(order.user, { $inc: { points: Math.floor(order.total * POINTS_PER_DOLLAR) } });
    }
    res.status(200).json(await withDetails(Order.findById(order._id)));
  } catch (error) {
    res.status(500).json({ message: 'Could not update the order', error: error.message });
  }
}

// PATCH /api/orders/:id/cancel – a customer cancels THEIR OWN order while it is still Pending
async function cancelMyOrder(req, res) {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid order id' });
    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (String(order.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only cancel your own orders' });
    }
    if (order.status !== 'Pending') {
      return res.status(400).json({ message: 'Only Pending orders can be cancelled' });
    }
    order.status = 'Cancelled';
    order.history.push({ status: 'Cancelled', at: new Date() });
    await order.save();
    res.status(200).json(await withDetails(Order.findById(order._id)));
  } catch (error) {
    res.status(500).json({ message: 'Could not cancel the order', error: error.message });
  }
}

module.exports = { createOrder, getMyOrders, getAllOrders, updateOrderStatus, cancelMyOrder, busyTableIds };
