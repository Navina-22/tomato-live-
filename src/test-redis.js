
require("dotenv").config();

const redis = require("./config/redis");

async function testRedis() {
    try {
        const result = await redis.ping();

        console.log("Redis test result:", result);

        await redis.set("tomato_live_test", "Connected successfully");

        const value = await redis.get("tomato_live_test");

        console.log("Redis stored value:", value);

    } catch (error) {
        console.error("Redis test failed:", error.message);
        process.exitCode = 1;
    } finally {
        await redis.quit();
    }
}

testRedis();
