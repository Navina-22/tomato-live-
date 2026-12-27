
const prisma = require("../config/database");
const redis = require("../config/redis");
const { sendOrderUpdate } = require("./tracking.controller");

// ============================================
// AUTOMATIC RIDER DISPATCH
// ============================================

async function dispatchReadyOrders() {
    const now = new Date();

    // Expire old pending offers
    await prisma.riderOffer.updateMany({
        where: {
            status: "PENDING",
            expiresAt: { lte: now }
        },
        data: {
            status: "EXPIRED"
        }
    });

    // Find paid READY orders without assigned riders
    const orders = await prisma.order.findMany({
        where: {
            status: "READY",
            riderId: null,
            payment: {
                is: { status: "SUCCEEDED" }
            }
        },
        include: {
            restaurant: true
        }
    });

    for (const order of orders) {
        const activeOffer = await prisma.riderOffer.findFirst({
            where: {
                orderId: order.id,
                status: "PENDING",
                expiresAt: { gt: now }
            }
        });

        if (activeOffer) continue;

        // Search riders within 10 km
        const nearbyRiders = await redis.geosearch(
            "riders:locations",
            "FROMLONLAT",
            order.restaurant.longitude,
            order.restaurant.latitude,
            "BYRADIUS",
            10,
            "km",
            "ASC",
            "COUNT",
            50
        );

        if (!nearbyRiders.length) continue;

        const previousOffers = await prisma.riderOffer.findMany({
            where: { orderId: order.id }
        });

        const candidates = [];

        for (const nearbyRiderId of nearbyRiders) {
            const rider = await prisma.riderProfile.findFirst({
                where: {
                    id: nearbyRiderId,
                    isAvailable: true,
                    lastSeen: {
                        gte: new Date(Date.now() - 60000)
                    }
                }
            });

            if (!rider) continue;

            const previousOffer = previousOffers.find(
                offer => offer.riderId === rider.id
            );

            if (
                previousOffer &&
                ["ACCEPTED", "REJECTED"].includes(previousOffer.status)
            ) {
                continue;
            }

            const activeOrders = await prisma.order.count({
                where: {
                    riderId: rider.id,
                    status: {
                        in: ["ACCEPTED", "READY", "PICKED_UP"]
                    }
                }
            });

            if (activeOrders >= rider.capacity) continue;

            candidates.push({
                rider,
                previousOffer
            });
        }

        // Offer to up to three riders
        for (const candidate of candidates.slice(0, 3)) {
            const expiry = new Date(Date.now() + 30000);

            if (candidate.previousOffer) {
                await prisma.riderOffer.update({
                    where: {
                        id: candidate.previousOffer.id
                    },
                    data: {
                        status: "PENDING",
                        expiresAt: expiry
                    }
                });
            } else {
                await prisma.riderOffer.create({
                    data: {
                        orderId: order.id,
                        riderId: candidate.rider.id,
                        status: "PENDING",
                        expiresAt: expiry
                    }
                });
            }

            console.log(
                "Rider offer created or renewed:",
                order.id,
                "->",
                candidate.rider.id
            );
        }
    }
}

// ============================================
// UPDATE RIDER LOCATION + SSE NOTIFICATION
// ============================================

const updateLocation = async (req, res) => {
    try {
        const riderId = req.params.id;
        const { latitude, longitude } = req.body;

        if (
            typeof latitude !== "number" ||
            typeof longitude !== "number" ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid latitude and longitude are required"
            });
        }

        const rider = await prisma.riderProfile.findUnique({
            where: { id: riderId }
        });

        if (!rider || rider.userId !== req.user.id) {
            return res.status(404).json({
                success: false,
                message: "Rider profile not found"
            });
        }

        // Save latest GPS location in PostgreSQL
        await prisma.$transaction([
            prisma.riderLocation.deleteMany({
                where: { riderId }
            }),
            prisma.riderLocation.create({
                data: {
                    riderId,
                    latitude,
                    longitude
                }
            }),
            prisma.riderProfile.update({
                where: { id: riderId },
                data: {
                    lastSeen: new Date()
                }
            })
        ]);

        // Save location in Redis GEO
        await redis.geoadd(
            "riders:locations",
            longitude,
            latitude,
            riderId
        );

        // Trigger dispatch
        await dispatchReadyOrders();

        // Find active orders assigned to this rider
        const activeOrders = await prisma.order.findMany({
            where: {
                riderId,
                status: {
                    in: ["ACCEPTED", "READY", "PICKED_UP"]
                }
            },
            select: {
                id: true
            }
        });

        console.log("Rider location updated:", riderId);
        console.log("Active orders found:", activeOrders);

        // Send live GPS updates to connected customers
        for (const order of activeOrders) {
            console.log("Sending SSE location event:", order.id);

            sendOrderUpdate(order.id, {
                event: "RIDER_LOCATION",
                orderId: order.id,
                riderId,
                latitude,
                longitude,
                updatedAt: new Date()
            });
        }

        return res.status(200).json({
            success: true,
            message: "Rider location updated successfully",
            activeOrders: activeOrders.length
        });

    } catch (error) {
        console.error("Location update error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update rider location"
        });
    }
};

// ============================================
// GET RIDER OFFERS
// ============================================

const getOffers = async (req, res) => {
    try {
        const riderId = req.params.id;

        const rider = await prisma.riderProfile.findUnique({
            where: { id: riderId }
        });

        if (!rider || rider.userId !== req.user.id) {
            return res.status(404).json({
                success: false,
                message: "Rider profile not found"
            });
        }

        await dispatchReadyOrders();

        const now = new Date();

        const offers = await prisma.riderOffer.findMany({
            where: {
                riderId,
                status: "PENDING",
                expiresAt: { gt: now }
            },
            select: {
                id: true,
                orderId: true
            }
        });

        return res.status(200).json({
            offers: offers.map(offer => ({
                offer_id: offer.id,
                order_id: offer.orderId
            }))
        });

    } catch (error) {
        console.error("Get offers error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve rider offers"
        });
    }
};

// ============================================
// ACCEPT RIDER OFFER
// ============================================

const acceptOffer = async (req, res) => {
    try {
        const { id: riderId, offerId } = req.params;

        const rider = await prisma.riderProfile.findUnique({
            where: { id: riderId }
        });

        if (!rider || rider.userId !== req.user.id) {
            return res.status(404).json({
                success: false,
                message: "Rider profile not found"
            });
        }

        // Perform assignment inside a transaction
        const acceptedOrderId = await prisma.$transaction(async (tx) => {
            const offer = await tx.riderOffer.findUnique({
                where: { id: offerId }
            });

            if (
                !offer ||
                offer.riderId !== riderId ||
                offer.status !== "PENDING" ||
                offer.expiresAt <= new Date()
            ) {
                throw new Error("Offer is invalid or expired");
            }

            const activeOrders = await tx.order.count({
                where: {
                    riderId,
                    status: {
                        in: ["ACCEPTED", "READY", "PICKED_UP"]
                    }
                }
            });

            if (activeOrders >= rider.capacity) {
                throw new Error("Rider capacity reached");
            }

            const assignment = await tx.order.updateMany({
                where: {
                    id: offer.orderId,
                    status: "READY",
                    riderId: null
                },
                data: {
                    riderId
                }
            });

            if (assignment.count !== 1) {
                throw new Error("Order has already been assigned");
            }

            await tx.riderOffer.update({
                where: { id: offerId },
                data: {
                    status: "ACCEPTED"
                }
            });

            await tx.riderOffer.updateMany({
                where: {
                    orderId: offer.orderId,
                    id: { not: offerId },
                    status: "PENDING"
                },
                data: {
                    status: "REJECTED"
                }
            });

            // Return actual order ID
            return offer.orderId;
        });

        // Notify customer using the correct order ID
        sendOrderUpdate(acceptedOrderId, {
            event: "RIDER_ASSIGNED",
            orderId: acceptedOrderId,
            riderId
        });

        return res.status(200).json({
            success: true,
            message: "Order offer accepted successfully"
        });

    } catch (error) {
        console.error("Accept offer error:", error);

        return res.status(409).json({
            success: false,
            message: error.message || "Unable to accept offer"
        });
    }
};

// ============================================
// EXPORT CONTROLLERS
// ============================================

module.exports = {
    updateLocation,
    getOffers,
    acceptOffer,
    dispatchReadyOrders
};
