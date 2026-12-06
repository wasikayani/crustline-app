// server/routes/authRoutes.js
// Q5: URL map for login and signup. Paths are relative to '/api/auth'.

const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register); // POST /api/auth/register
router.post('/login', login); //       POST /api/auth/login
router.get('/me', protect, getMe); //  GET  /api/auth/me   (A3: loyalty points)

module.exports = router;
