const prisma = require("./config/database");

async function checkOrders() {
    try {
        const orders = await prisma.order.findMany({
            select: {
                id: true,
                status: true,
                total: true
            }
        });

        console.log("Orders in database:");
        console.log(orders);

    } catch (error) {
        console.log(error);
    } finally {
        await prisma.$disconnect();
    }
}

checkOrders();