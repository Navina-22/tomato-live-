
const crypto = require("crypto");
const prisma = require("../config/database");

const WEBHOOK_SECRET = "whsec_aiopen_r2_test";

const paymentWebhook = async (req, res) => {
    try {
        const signatureHeader = req.headers["x-signature"];

        // Ensure raw request body is available
        if (!Buffer.isBuffer(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Raw webhook body is required"
            });
        }

        // Check signature header
        if (!signatureHeader || typeof signatureHeader !== "string") {
            return res.status(401).json({
                success: false,
                message: "Missing webhook signature"
            });
        }

        // Extract timestamp and signature
        const timestampMatch = signatureHeader.match(/t=(\d+)/);
        const signatureMatch = signatureHeader.match(/v1=([a-fA-F0-9]{64})/);

        const timestamp = timestampMatch ? timestampMatch[1] : null;
        const receivedSignature = signatureMatch ? signatureMatch[1] : null;

        if (!timestamp || !receivedSignature) {
            return res.status(401).json({
                success: false,
                message: "Invalid signature format"
            });
        }

        // Reject timestamps outside the 5-minute window
        if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) {
            return res.status(401).json({
                success: false,
                message: "Webhook timestamp expired"
            });
        }

        // Verify HMAC SHA256 signature
        const rawBody = req.body.toString("utf8");
        const signedPayload = `${timestamp}.${rawBody}`;

        const expectedSignature = crypto
            .createHmac("sha256", WEBHOOK_SECRET)
            .update(signedPayload)
            .digest("hex");

        const receivedBuffer = Buffer.from(receivedSignature, "hex");
        const expectedBuffer = Buffer.from(expectedSignature, "hex");

        if (
            receivedBuffer.length !== expectedBuffer.length ||
            !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid webhook signature"
            });
        }

        // Parse verified event
        const event = JSON.parse(rawBody);

        if (
            !event.id ||
            event.type !== "payment.succeeded" ||
            !event.data ||
            !event.data.order_id ||
            event.data.amount === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment event"
            });
        }

        const orderId = event.data.order_id;
        const amount = Number(event.data.amount);

        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment amount"
            });
        }

        // Process payment and event atomically
        await prisma.$transaction(async (tx) => {
            const existingEvent = await tx.paymentWebhookEvent.findUnique({
                where: { id: event.id }
            });

            if (existingEvent) {
                return;
            }

            const payment = await tx.payment.findUnique({
                where: { orderId }
            });

            if (!payment) {
                throw new Error("Payment record not found");
            }

            if (Number(payment.amount) !== amount) {
                throw new Error("Payment amount mismatch");
            }

            if (payment.status !== "SUCCEEDED") {
                await tx.payment.update({
                    where: { orderId },
                    data: { status: "SUCCEEDED" }
                });
            }

            await tx.paymentWebhookEvent.create({
                data: {
                    id: event.id,
                    type: event.type
                }
            });
        });

        return res.status(200).json({
            success: true,
            message: "Payment verified successfully"
        });

    } catch (error) {
        if (error.code === "P2002") {
            return res.status(200).json({
                success: true,
                message: "Webhook already processed"
            });
        }

        console.error("Payment webhook error:", error);

        return res.status(400).json({
            success: false,
            message: error.message || "Payment webhook failed"
        });
    }
};

module.exports = { paymentWebhook };
