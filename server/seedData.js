// server/seedData.js
// Inserts the demo data (users, menu, tables, a few bookings) into an EMPTY database.
// Used by:  npm run seed  (seed.js empties the collections first)
//           server.js     (fills a brand-new online database by itself on first start)

const User = require('./models/User');
const MenuItem = require('./models/MenuItem');
const Table = require('./models/Table');
const Reservation = require('./models/Reservation');

const users = require('./data/users');
const menuItems = require('./data/menuItems');
const tables = require('./data/tables');

async function seedData() {
  const createdUsers = await User.create(users); // runs the bcrypt password hook
  const regionalPrices = require('./data/regionalPrices');
  const createdItems = await MenuItem.insertMany(
    menuItems.map((m) => ({ ...m, prices: regionalPrices[m.name] })),
  );
  const createdTables = await Table.insertMany(tables);

  console.log(`Inserted ${createdUsers.length} users (passwords hashed)`);
  console.log(`Inserted ${createdItems.length} menu items`);
  console.log(`Inserted ${createdTables.length} tables`);

  // A few demo bookings (dates relative to today)
  const guests = createdUsers.find((u) => u.email === 'guests@crustline.demo');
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
    phone: '555-0100',
    status,
  });
  const createdBookings = await Reservation.insertMany([
    booking(1, '19:00', 6, 6, 'Mike', 'Confirmed'),
    booking(1, '19:00', 7, 8, 'Jessica', 'Confirmed'),
    booking(1, '19:00', 8, 10, 'Tony', 'Confirmed'),
    booking(1, '13:00', 5, 3, 'Chris Miller', 'Pending'),
    booking(2, '19:00', 3, 4, 'Emily Johnson', 'Pending'),
  ]);
  console.log(`Inserted ${createdBookings.length} demo reservations`);
}

// Give every dish its Pakistan and UK price if it does not have one yet
async function addRegionalPrices() {
  const prices = require('./data/regionalPrices');
  const items = await MenuItem.find({ $or: [{ 'prices.PKR': { $exists: false } }, { 'prices.GBP': { $exists: false } }] });
  for (const item of items) {
    const p = prices[item.name];
    if (!p) continue; // dishes added later by the manager use the estimate in config/regions.js
    // eslint-disable-next-line no-await-in-loop
    await MenuItem.updateOne({ _id: item._id }, { $set: { 'prices.PKR': p.PKR, 'prices.GBP': p.GBP } });
  }
}

// Fill the database only if it has no menu yet (safe to call on every server start)
async function seedIfEmpty() {
  if ((await MenuItem.countDocuments()) > 0) {
    await addRegionalPrices();
    return false;
  }
  console.log('Empty database found - loading the demo data...');
  await seedData();
  return true;
}

module.exports = { seedData, seedIfEmpty };
