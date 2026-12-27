
require("dotenv").config();

const dispatchQueue = require("./config/queue");

async function checkQueue() {
    try {
        const counts = await dispatchQueue.getJobCounts(
            "waiting",
            "active",
            "completed",
            "failed",
            "delayed"
        );

        console.log("\n========== DISPATCH QUEUE STATUS ==========");
        console.log(counts);

        const jobs = await dispatchQueue.getJobs(
            ["waiting", "active", "failed"],
            0,
            10
        );

        console.log("\n========== AVAILABLE JOBS ==========");

        for (const job of jobs) {
            console.log({
                id: job.id,
                name: job.name,
                data: job.data,
                state: await job.getState(),
                failedReason: job.failedReason || null
            });
        }

        console.log("\n========== CHECK COMPLETED ==========");

    } catch (error) {
        console.error("Queue check failed:", error.message);
    } finally {
        await dispatchQueue.close();
    }
}

checkQueue();
