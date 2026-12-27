
const { sendOrderUpdate } = require("./tracking.controller");
const prisma = require("../config/database");
const dispatchQueue = require("../config/queue");

// Create order with idempotency
const createOrder = async (req, res) => {
    try {
        const { restaurantId, total } = req.body;
        const idempotencyKey = req.headers["idempotency-key"];

        if (!idempotencyKey) {
            return res.status(400).json({
                success: false,
                message: "Idempotency-Key header is required"
            });
        }

        if (!restaurantId || !Number.isFinite(Number(total)) || Number(total) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid restaurantId and total are required"
            });
        }

        const existingKey = await prisma.idempotencyKey.findUnique({
            where: { key: idempotencyKey }
        });

        if (existingKey && existingKey.orderId) {
            const existingOrder = await prisma.order.findUnique({
                where: { id: existingKey.orderId },
                include: { payment: true }
            });

            if (existingOrder) {
                return res.status(200).json({
                    success: true,
                    message: "Existing order returned",
                    order: existingOrder
                });
            }
        }

        const restaurant = await prisma.restaurant.findUnique({
            where: { id: restaurantId }
        });

        if (!restaurant || !restaurant.isActive) {
            return res.status(404).json({
                success: false,
                message: "Restaurant not found or inactive"
            });
        }

        const order = await prisma.$transaction(async (tx) => {
            const newOrder = await tx.order.create({
                data: {
                    customerId: req.user.id,
                    restaurantId,
                    total: Number(total)
                }
            });

            await tx.payment.create({
                data: {
                    orderId: newOrder.id,
                    amount: Number(total),
                    status: "PENDING"
                }
            });

            await tx.idempotencyKey.create({
                data: {
                    key: idempotencyKey,
                    orderId: newOrder.id
                }
            });

            return newOrder;
        });

        return res.status(201).json({
            success: true,
            message: "Order created. Payment is pending.",
            order
        });

    } catch (error) {
        if (error.code === "P2002") {
            const existingKey = await prisma.idempotencyKey.findUnique({
                where: { key: req.headers["idempotency-key"] }
            });

            if (existingKey && existingKey.orderId) {
                const existingOrder = await prisma.order.findUnique({
                    where: { id: existingKey.orderId },
                    include: { payment: true }
                });

                if (existingOrder) {
                    return res.status(200).json({
                        success: true,
                        message: "Existing order returned",
                        order: existingOrder
                    });
                }
            }
        }

        console.error("Create order error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create order"
        });
    }
};

// Get order details
const getOrder = async (req, res) => {
    try {
        const { id } = req.params;

        const order = await prisma.order.findUnique({
            where: { id },
            include: {
                restaurant: true,
                payment: true,
                customer: {
                    select: {
                        id: true,
                        name: true,
                        email: true
                    }
                }
            }
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        if (
            req.user.role === "CUSTOMER" &&
            order.customerId !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot view this order"
            });
        }

        return res.status(200).json({
            success: true,
            order
        });

    } catch (error) {
        console.error("Get order error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve order"
        });
    }
};

// Update order status and trigger dispatch
const updateOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const allowedTransitions = {
            PLACED: "ACCEPTED",
            ACCEPTED: "READY",
            READY: "PICKED_UP",
            PICKED_UP: "DELIVERED"
        };

        if (!status) {
            return res.status(400).json({
                success: false,
                message: "Status is required"
            });
        }

        const order = await prisma.order.findUnique({
            where: { id },
            include: { payment: true }
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        if (
            req.user.role !== "RESTAURANT" &&
            req.user.role !== "ADMIN"
        ) {
            return res.status(403).json({
                success: false,
                message: "Only restaurant or admin can update order status"
            });
        }

        if (req.user.role === "RESTAURANT") {
            const restaurant = await prisma.restaurant.findUnique({
                where: { ownerId: req.user.id }
            });

            if (!restaurant || order.restaurantId !== restaurant.id) {
                return res.status(403).json({
                    success: false,
                    message: "You cannot update this restaurant's order"
                });
            }
        }

        if (
            status === "ACCEPTED" &&
            (!order.payment || order.payment.status !== "SUCCEEDED")
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment must succeed before accepting the order"
            });
        }

        if (allowedTransitions[order.status] !== status) {
            return res.status(400).json({
                success: false,
                message: `Invalid status transition from ${order.status} to ${status}`
            });
        }

        const updatedOrder = await prisma.order.update({
            where: { id },
            data: { status }
        });

        // Notify customers about order status changes
        sendOrderUpdate(id, {
            event: "ORDER_STATUS",
            orderId: id,
            status: updatedOrder.status,
            updatedAt: updatedOrder.updatedAt
        });

        // Automatically enqueue dispatch when order becomes READY
        if (status === "READY") {
            await dispatchQueue.add(
                "dispatch-ready-order",
                { orderId: id },
                {
                    attempts: 3,
                    backoff: {
                        type: "exponential",
                        delay: 1000
                    },
                    removeOnComplete: true
                }
            );

            console.log("Dispatch job queued for order:", id);
        }

        return res.status(200).json({
            success: true,
            message: status === "READY"
                ? "Order marked READY and dispatch job queued"
                : "Order status updated successfully",
            order: updatedOrder
        });

    } catch (error) {
        console.error("Update status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update order status"
        });
    }
};

module.exports = {
    createOrder,
    getOrder,
    updateOrderStatus
};
