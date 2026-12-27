
const express = require("express");

const {
    createOrder,
    getOrder,
    updateOrderStatus
} = require("../controllers/order.controller");

const {
    authenticate,
    authorize
} = require("../middleware/auth.middleware");

const router = express.Router();

// Create order
router.post(
    "/",
    authenticate,
    authorize("CUSTOMER"),
    createOrder
);

// Get order details
router.get(
    "/:id",
    authenticate,
    getOrder
);

// Update order status
router.post(
    "/:id/status",
    authenticate,
    authorize("RESTAURANT", "ADMIN"),
    updateOrderStatus
);

module.exports = router;
