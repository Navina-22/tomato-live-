
require("dotenv").config();

console.log("SERVER EVAL FLAG:", process.env.ENABLE_EVAL_ACTORS);

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const swaggerUi = require("swagger-ui-express");

require("./workers/dispatch.worker");

const prisma = require("./config/database");

// Route imports
const authRoutes = require("./routes/auth.routes");
const orderRoutes = require("./routes/order.routes");
const paymentRoutes = require("./routes/payment.routes");
const riderRoutes = require("./routes/rider.routes");
const trackingRoutes = require("./routes/tracking.routes");
const evalRoutes = require("./routes/eval.routes");
const supportRoutes = require("./routes/support.routes");

// Swagger documentation
const openapiSpec = require("./docs/openapi");

const app = express();

// Middleware
app.use(cors());
app.use(helmet());

// Payment webhook must receive raw body
app.use("/api/payments/webhook", paymentRoutes);

// Parse JSON for remaining routes
app.use(express.json());

// API routes
app.use("/api/eval", evalRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/riders", riderRoutes);
app.use("/api/orders", trackingRoutes);
app.use("/api/support", supportRoutes);

// Swagger API documentation
app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openapiSpec)
);

// Health check
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to Tomato Live API!",
        status: "Server is running",
        documentation: "/docs"
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found"
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error("Server error:", err);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || "Internal server error"
    });
});

// Start server
const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        await prisma.$connect();

        console.log("PostgreSQL connected successfully!");

        app.listen(PORT, () => {
            console.log("-----------------------------------");
            console.log("Tomato Live API is running!");
            console.log(`Server: http://localhost:${PORT}`);
            console.log(`Swagger: http://localhost:${PORT}/docs`);
            console.log("-----------------------------------");
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();
