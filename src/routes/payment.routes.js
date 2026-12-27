
const express = require("express");
const router = express.Router();

const {
    paymentWebhook
} = require("../controllers/payment.controller");

// This route must receive the raw request body for signature verification
router.post("/", express.raw({ type: "application/json" }), paymentWebhook);

module.exports = router;
