// server/routes/tableRoutes.js
// Q7: paths are relative to '/api/tables'.

const express = require('express');
const { getTables } = require('../controllers/tableController');

const router = express.Router();

router.get('/', getTables); // GET /api/tables (public)

module.exports = router;
