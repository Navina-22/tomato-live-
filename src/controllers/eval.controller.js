
const prisma = require("../config/database");
const redis = require("../config/redis");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const createEvalActors = async (req, res) => {
    try {
        // Debug: check environment variable received by controller
        console.log(
            "CONTROLLER EVAL FLAG:",
            process.env.ENABLE_EVAL_ACTORS
        );

        // Endpoint is available only when explicitly enabled
        if (
            String(process.env.ENABLE_EVAL_ACTORS)
                .trim()
                .toLowerCase() !== "true"
        ) {
            return res.status(403).json({
                success: false,
                message: "Evaluation actors endpoint is disabled"
            });
        }

        const {
            riders,
            restaurants,
            customers,
            near,
            rider_capacity
        } = req.body || {};

        // Validate actor counts
        const counts = [riders, restaurants, customers];

        if (
            counts.some(
                count =>
                    !Number.isInteger(count) ||
                    count < 0 ||
                    count > 100
            )
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Riders, restaurants and customers must be integers between 0 and 100"
            });
        }

        // Validate coordinates
        if (
            !near ||
            typeof near.lat !== "number" ||
            typeof near.lng !== "number" ||
            !Number.isFinite(near.lat) ||
            !Number.isFinite(near.lng) ||
            near.lat < -90 ||
            near.lat > 90 ||
            near.lng < -180 ||
            near.lng > 180
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid near.lat and near.lng coordinates are required"
            });
        }

        // Validate rider capacity
        const capacity = rider_capacity ?? 2;

        if (
            !Number.isInteger(capacity) ||
            capacity < 1 ||
            capacity > 10
        ) {
            return res.status(400).json({
                success: false,
                message: "Rider capacity must be an integer between 1 and 10"
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is missing");
        }

        const makeEmail = () =>
            `eval-${crypto.randomUUID()}@tomato-live.test`;

        const makeToken = (user) =>
            jwt.sign(
                {
                    id: user.id,
                    role: user.role
                },
                process.env.JWT_SECRET,
                { expiresIn: "1d" }
            );

        // Generate nearby coordinates
        const nearbyLocation = () => {
            const latitude = Math.max(
                -90,
                Math.min(
                    90,
                    near.lat + (Math.random() - 0.5) * 0.01
                )
            );

            const longitude = Math.max(
                -180,
                Math.min(
                    180,
                    near.lng + (Math.random() - 0.5) * 0.01
                )
            );

            return {
                latitude,
                longitude
            };
        };

        const passwordHash = await bcrypt.hash(
            crypto.randomBytes(32).toString("hex"),
            10
        );

        // Create all actors in one database transaction
        const result = await prisma.$transaction(async (tx) => {
            const customerActors = [];
            const restaurantActors = [];
            const riderActors = [];

            // Create customers
            for (let i = 0; i < customers; i++) {
                const user = await tx.user.create({
                    data: {
                        name: `Eval Customer ${i + 1}`,
                        email: makeEmail(),
                        password: passwordHash,
                        role: "CUSTOMER"
                    }
                });

                customerActors.push({
                    id: user.id,
                    token: makeToken(user)
                });
            }

            // Create restaurants and restaurant owners
            for (let i = 0; i < restaurants; i++) {
                const location = nearbyLocation();

                const owner = await tx.user.create({
                    data: {
                        name: `Eval Restaurant Owner ${i + 1}`,
                        email: makeEmail(),
                        password: passwordHash,
                        role: "RESTAURANT"
                    }
                });

                const restaurant = await tx.restaurant.create({
                    data: {
                        name: `Eval Restaurant ${i + 1}`,
                        address: "Evaluation Test Location",
                        latitude: location.latitude,
                        longitude: location.longitude,
                        isActive: true,
                        ownerId: owner.id
                    }
                });

                restaurantActors.push({
                    id: restaurant.id,
                    user_id: owner.id,
                    token: makeToken(owner)
                });
            }

            // Create riders and rider profiles
            for (let i = 0; i < riders; i++) {
                const location = nearbyLocation();

                const user = await tx.user.create({
                    data: {
                        name: `Eval Rider ${i + 1}`,
                        email: makeEmail(),
                        password: passwordHash,
                        role: "RIDER"
                    }
                });

                const rider = await tx.riderProfile.create({
                    data: {
                        userId: user.id,
                        isAvailable: true,
                        capacity,
                        lastSeen: new Date()
                    }
                });

                riderActors.push({
                    id: rider.id,
                    user_id: user.id,
                    token: makeToken(user),
                    capacity,
                    latitude: location.latitude,
                    longitude: location.longitude
                });
            }

            return {
                customers: customerActors,
                restaurants: restaurantActors,
                riders: riderActors
            };
        });

        // Add rider locations to Redis GEO
        for (const rider of result.riders) {
            await redis.geoadd(
                "riders:locations",
                rider.longitude,
                rider.latitude,
                rider.id
            );
        }

        // Remove internal coordinates from response
        const responseRiders = result.riders.map(
            ({ latitude, longitude, ...rider }) => rider
        );

        console.log("Evaluation actors created successfully");

        return res.status(201).json({
            success: true,
            message: "Evaluation actors created successfully",
            actors: {
                customers: result.customers,
                restaurants: result.restaurants,
                riders: responseRiders
            }
        });

    } catch (error) {
        console.error("Evaluation actors error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create evaluation actors",
            error: error.message
        });
    }
};

module.exports = {
    createEvalActors
};
