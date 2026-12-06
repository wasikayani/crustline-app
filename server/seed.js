// server/seed.js
// Q3: fills the database with the A1 mock data.  Run:  npm run seed
// Q5: User.create runs the password-hashing hook in models/User.js, so seed users are stored hashed.
// 1. connect  2. empty every collection  3. insert users, menu items, tables (+ Q7 demo bookings)  4. disconnect

require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('./config/db');

const User = require('./models/User');
const MenuItem = require('./models/MenuItem');
const Table = require('./models/Table');
const Reservation = require('./models/Reservation');
const Order = require('./models/Order');

const users = require('./data/users');
const menuItems = require('./data/menuItems');
const tables = require('./data/tables');

async function seed() {
  await connectDB();

  // Empty the collections first, so running the seed twice does not create duplicates
  await Promise.all([
    User.deleteMany({}),
    MenuItem.deleteMany({}),
    Table.deleteMany({}),
    Reservation.deleteMany({}),
    Order.deleteMany({}),
  ]);
  console.log('Collections emptied');

  const createdUsers = await User.create(users);
  const createdItems = await MenuItem.insertMany(menuItems);
  const createdTables = await Table.insertMany(tables);

  console.log(`Inserted ${createdUsers.length} users (passwords hashed)`);
  console.log(`Inserted ${createdItems.length} menu items`);
  console.log(`Inserted ${createdTables.length} tables`);

  // Q7: a few demo bookings (dates relative to today), so the app has full slots
  // and the manager has requests to accept or decline.
  const guests = createdUsers.find((u) => u.email === 'guests@hearthslice.demo');
  const tableByNumber = (n) => createdTables.find((t) => t.number === n)._id;
  const dayKey = (daysFromToday) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromToday);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const booking = (days, time, tableNumber, partySize, name, status) => ({
    user: guests._id,
    table: tableByNumber(tableNumber),
    date: dayKey(days),
    time,
    partySize,
    name,
    phone: '0300-1234567',
    status,
  });
  const createdBookings = await Reservation.insertMany([
    // Tomorrow 19:00 – the big tables are taken
    booking(1, '19:00', 6, 6, 'Hamza', 'Confirmed'),
    booking(1, '19:00', 7, 8, 'Ayesha', 'Confirmed'),
    booking(1, '19:00', 8, 10, 'Bilal', 'Confirmed'),
    // Waiting for the manager
    booking(1, '13:00', 5, 3, 'Omar Farooq', 'Pending'),
    booking(2, '19:00', 3, 4, 'Fatima Noor', 'Pending'),
  ]);
  console.log(`Inserted ${createdBookings.length} demo reservations`);
  console.log('Seeding finished');
}

seed()
  .catch((error) => {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
