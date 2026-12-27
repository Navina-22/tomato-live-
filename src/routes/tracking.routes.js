
const express = require("express");
const router = express.Router();

const { trackOrder } = require("../controllers/tracking.controller");
const {
    authenticate
} = require("../middleware/auth.middleware");

router.get("/:id/track", authenticate, trackOrder);

module.exports = router;
