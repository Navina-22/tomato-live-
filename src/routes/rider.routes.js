
const express = require("express");
const router = express.Router();

const {
    updateLocation,
    getOffers,
    acceptOffer
} = require("../controllers/rider.controller");

const {
    authenticate,
    authorize
} = require("../middleware/auth.middleware");

router.post(
    "/:id/location",
    authenticate,
    authorize("RIDER"),
    updateLocation
);

router.get(
    "/:id/offers",
    authenticate,
    authorize("RIDER"),
    getOffers
);

router.post(
    "/:id/offers/:offerId/accept",
    authenticate,
    authorize("RIDER"),
    acceptOffer
);

module.exports = router;
