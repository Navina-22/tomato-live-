
const express = require("express");
const router = express.Router();

const { supportAsk } = require("../controllers/support.controller");
const { authenticate } = require("../middleware/auth.middleware");

router.post("/ask", authenticate, supportAsk);

module.exports = router;
