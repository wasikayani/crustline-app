// server/server.js
// Crustline API – the Express server for the Restaurant App (Assignment 2).
// Q2: basic setup – environment variables, middleware, health check,
//     404 handler for unknown routes and a JSON error handler.
// Q3: connects to MongoDB before the server starts listening.
// Q4: menu API routes (/api/menu).
// Q5: login/signup routes (/api/auth) and JWT_SECRET check.
// Q7: orders, reservations and tables routes.

require('dotenv').config({ quiet: true }); // loads PORT, MONGO_URI ... from the .env file into process.env

const os = require('os');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

// Q5: tokens cannot be created or checked without a secret – stop early with a clear message
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Add it to server/.env (see .env.example).');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5055; // A3: different from A2 (5000)

// ---------- Middleware (runs before every route) ----------
app.use(cors()); // allow the Expo app (other origin) to call this API
app.use(express.json()); // read JSON request bodies into req.body
app.use(express.urlencoded({ extended: true })); // Safepay sends its return as a form post

// ---------- Routes ----------
// Health check: quick way to see if the server is running and reachable
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'crustline', time: new Date().toISOString() });
});

// A3: countries the demo supports (currency, tax label, points rule)
app.get('/api/regions', (req, res) => {
  res.json(Object.values(require('./config/regions').REGIONS));
});

// Q5: register and login
app.use('/api/auth', require('./routes/authRoutes'));

// Q4: every URL starting with /api/menu is handled by the menu routes file
app.use('/api/menu', require('./routes/menuRoutes'));

// Q7: orders, table bookings and the list of tables
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));
app.use('/api/tables', require('./routes/tableRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));

// ---------- 404: any URL that did not match a route above ----------
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// ---------- Error handler (must be last, has 4 parameters) ----------
// Any error thrown in a route ends up here and is sent back as JSON.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Server error:', err.message);
  res.status(500).json({ message: 'Server error', error: err.message });
});

// Laptop's Wi-Fi IP address – the phone must use this instead of "localhost"
function getLocalIp() {
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const a of addresses || []) {
      if (a.family === 'IPv4' && !a.internal) return a.address;
    }
  }
  return 'localhost';
}

// Connect to the database first, then start listening for requests.
// '0.0.0.0' = accept requests from other devices on the same Wi-Fi, not only this laptop
// A3: a brand-new online database (MongoDB Atlas) gets the demo data on first start
const { seedIfEmpty } = require('./seedData');

connectDB().then(async () => {
  try {
    await seedIfEmpty();
  } catch (err) {
    console.error('Demo data was not loaded:', err.message);
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`From your phone open: http://${getLocalIp()}:${PORT}/api/health`);
  });
});
