
const Redis = require("ioredis");

if (!process.env.REDIS_URL) {
    throw new Error("REDIS_URL is missing from .env");
}

const redis = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    connectTimeout: 10000,
    retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 500, 2000);
    }
});

redis.on("connect", () => {
    console.log("Upstash Redis connected!");
});

redis.on("error", (error) => {
    console.error("Redis connection error:", error.message);
});

module.exports = redis;
