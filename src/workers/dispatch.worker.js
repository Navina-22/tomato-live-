
const { Worker } = require("bullmq");
const redis = require("../config/redis");
const prisma = require("../config/database");
const { dispatchReadyOrders } = require("../controllers/rider.controller");

const worker = new Worker(
    "order-dispatch",
    async (job) => {
        console.log("Processing dispatch job:", job.id);

        await dispatchReadyOrders();

        return { success: true };
    },
    {
        connection: redis,
        concurrency: 5
    }
);

worker.on("completed", (job) => {
    console.log("Dispatch job completed:", job.id);
});

worker.on("failed", (job, error) => {
    console.error("Dispatch job failed:", error.message);
});

console.log("Tomato Live dispatch worker started!");
worker.on("error", (error) => {
    console.error("BullMQ worker error:", error);
});

module.exports = worker;
