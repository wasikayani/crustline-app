// server/seed.js
// Resets the database to the demo data.  Run:  npm run seed
// 1. connect  2. empty every collection  3. insert the demo data (seedData.js)  4. disconnect
// User.create runs the password-hashing hook in models/User.js, so seed users are stored hashed.

require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('./config/db');

const User = require('./models/User');
const MenuItem = require('./models/MenuItem');
const Table = require('./models/Table');
const Reservation = require('./models/Reservation');
const Order = require('./models/Order');
const { seedData } = require('./seedData');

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

  await seedData();
  console.log('Seeding finished');
}

seed()
  .catch((error) => {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
