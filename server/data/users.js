// server/data/users.js
// Demo accounts from A1 (seeded into MongoDB).

module.exports = [
  { name: 'Ali Raza', email: 'customer@crustline.demo', password: 'customer123', role: 'customer' },
  { name: 'Sara Khan', email: 'manager@crustline.demo', password: 'manager123', role: 'manager' },
  // Q7: owner of the demo bookings made by "other guests" in seed.js
  { name: 'Walk-in Guests', email: 'guests@crustline.demo', password: 'guests123', role: 'customer' },
];
