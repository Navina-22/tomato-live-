
const prisma = require("../config/database");

// Store active SSE connections
const clients = new Map();

// Send order updates to connected customers
function sendOrderUpdate(orderId, data) {
    const connections = clients.get(orderId);

    if (!connections) return;

    const message = `data: ${JSON.stringify(data)}\n\n`;

    connections.forEach((res) => {
        res.write(message);
    });
}

// SSE tracking endpoint
const trackOrder = async (req, res) => {
    try {
        const { id } = req.params;

        const order = await prisma.order.findUnique({
            where: { id },
            include: {
                restaurant: true,
                rider: {
                    include: {
                        user: {
                            select: {
                                name: true,
                                phone: true
                            }
                        },
                        locations: {
                            orderBy: {
                                createdAt: "desc"
                            },
                            take: 1
                        }
                    }
                },
                payment: true
            }
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        // Only customer who owns the order or admin can track
        if (
            req.user.role !== "ADMIN" &&
            order.customerId !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to track this order"
            });
        }

        // SSE headers
        res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        });

        res.write("retry: 5000\n\n");

        // Send initial order details
        res.write(`data: ${JSON.stringify({
            event: "ORDER_STATUS",
            orderId: order.id,
            status: order.status,
            paymentStatus: order.payment?.status || "PENDING",
            rider: order.rider ? {
                id: order.rider.id,
                name: order.rider.user.name,
                phone: order.rider.user.phone,
                location: order.rider.locations[0] || null
            } : null,
            updatedAt: order.updatedAt
        })}\n\n`);

        // Register connection
        if (!clients.has(id)) {
            clients.set(id, new Set());
        }

        clients.get(id).add(res);

        console.log("SSE client connected for order:", id);

        // Send heartbeat every 20 seconds
        const heartbeat = setInterval(() => {
            res.write(": heartbeat\n\n");
        }, 20000);

        // Clean up on disconnect
        req.on("close", () => {
            clearInterval(heartbeat);

            const connections = clients.get(id);

            if (connections) {
                connections.delete(res);

                if (connections.size === 0) {
                    clients.delete(id);
                }
            }

            console.log("SSE client disconnected for order:", id);
        });

    } catch (error) {
        console.error("Tracking error:", error);

        if (!res.headersSent) {
            return res.status(500).json({
                success: false,
                message: "Unable to track order"
            });
        }

        res.end();
    }
};

module.exports = {
    trackOrder,
    sendOrderUpdate
};
