const prisma = require("./config/database");

async function testConnection() {
    try {
        await prisma.$connect();
        console.log("PostgreSQL connected successfully!");
    } catch (error) {
        console.log("Connection failed:", error.message);
    } finally {
        await prisma.$disconnect();
    }
}

testConnection();