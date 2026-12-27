
require("dotenv").config();

const dispatchQueue = require("./config/queue");

async function testDispatchQueue() {
    try {
        console.log("Adding a test dispatch job...");

        const job = await dispatchQueue.add(
            "test-dispatch",
            {
                orderId: "2ed38194-c4b1-4f59-bd40-18b0ae02d72c"
            },
            {
                attempts: 1,
                removeOnComplete: false,
                removeOnFail: false
            }
        );

        console.log("Test job added:", job.id);
        console.log("Waiting for worker...");

        await new Promise(resolve => setTimeout(resolve, 5000));

        const state = await job.getState();

        console.log("Job ID:", job.id);
        console.log("Job state:", state);

        if (state === "failed") {
            console.log("Failure reason:", job.failedReason);
        }

    } catch (error) {
        console.error("Test failed:", error.message);
    } finally {
        await dispatchQueue.close();
    }
}

testDispatchQueue();
