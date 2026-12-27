
const prisma = require("../config/database");

const supportAsk = async (req, res) => {
    try {
        const { order_id, question } = req.body || {};

        // Validate input
        if (!order_id || !question || typeof question !== "string") {
            return res.status(400).json({
                success: false,
                message: "order_id and question are required"
            });
        }

        // Fetch actual order information
        const order = await prisma.order.findUnique({
            where: {
                id: order_id
            },
            include: {
                restaurant: true,
                payment: true,
                rider: {
                    include: {
                        user: true,
                        locations: {
                            orderBy: {
                                createdAt: "desc"
                            },
                            take: 1
                        }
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

        // Check customer ownership unless the user is admin
        if (
            req.user.role !== "ADMIN" &&
            order.customerId !== req.user.id
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view this order"
            });
        }

        const normalizedQuestion = question.toLowerCase();

        const status = order.status;
        const paymentStatus = order.payment?.status || "UNKNOWN";
        const rider = order.rider;
        const latestLocation = rider?.locations?.[0];

        let answer = "";
        let delayReason = null;

        // Determine delivery delay reason from real order data
        const elapsedMinutes =
            (Date.now() - new Date(order.createdAt).getTime()) / 60000;

        if (status === "CANCELLED") {
            delayReason = "The order has been cancelled.";
        } else if (paymentStatus !== "SUCCEEDED") {
            delayReason = "Payment has not been successfully completed.";
        } else if (status === "PLACED") {
            delayReason = "The restaurant has not accepted the order yet.";
        } else if (status === "ACCEPTED") {
            delayReason = "The restaurant is preparing the order.";
        } else if (status === "READY" && !rider) {
            delayReason = "Waiting for an available delivery rider.";
        } else if (status === "PICKED_UP") {
            delayReason = "The rider is delivering the order.";
        }

        // Answer order status questions
        if (
            normalizedQuestion.includes("status") ||
            normalizedQuestion.includes("where") ||
            normalizedQuestion.includes("track")
        ) {
            answer = `Your order is currently ${status}.`;

            if (rider) {
                answer += ` Your delivery rider is ${rider.user.name}.`;
            } else if (status !== "DELIVERED" && status !== "CANCELLED") {
                answer += " A delivery rider has not been assigned yet.";
            }

            if (latestLocation) {
                answer += ` The latest available rider location is latitude ${latestLocation.latitude}, longitude ${latestLocation.longitude}.`;
            }
        }

        // Answer delay questions
        else if (
            normalizedQuestion.includes("late") ||
            normalizedQuestion.includes("delay") ||
            normalizedQuestion.includes("why")
        ) {
            if (status === "DELIVERED") {
                answer = "Your order has already been delivered. There is no current delivery delay.";
            } else if (status === "CANCELLED") {
                answer = "Your order has been cancelled.";
            } else {
                answer = delayReason || "The available order information does not identify a delay reason.";

                if (elapsedMinutes > 30) {
                    answer += " The order has been open for more than 30 minutes.";
                }
            }
        }

        // Answer payment questions
        else if (
            normalizedQuestion.includes("payment") ||
            normalizedQuestion.includes("paid") ||
            normalizedQuestion.includes("money")
        ) {
            answer = `Your payment status is ${paymentStatus}.`;
        }

        // Answer restaurant questions
        else if (
            normalizedQuestion.includes("restaurant") ||
            normalizedQuestion.includes("food")
        ) {
            answer = `Your order is from ${order.restaurant.name}. Current order status: ${status}.`;
        }

        // Fallback response
        else {
            answer = `I found your order. Its current status is ${status} and payment status is ${paymentStatus}. Please ask about your order status, delivery delay, restaurant, or payment.`;
        }

        return res.status(200).json({
            success: true,
            order_id: order.id,
            question,
            answer,
            order_status: status,
            payment_status: paymentStatus,
            delay_reason: delayReason,
            order_age_minutes: Math.floor(elapsedMinutes)
        });

    } catch (error) {
        console.error("Support API error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to process support request"
        });
    }
};

module.exports = {
    supportAsk
};
