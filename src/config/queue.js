
const { Queue } = require("bullmq");
const redis = require("./redis");

const dispatchQueue = new Queue("order-dispatch", {
    connection: redis
});

module.exports = dispatchQueue;
