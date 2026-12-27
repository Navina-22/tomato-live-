require("dotenv").config();
const prisma = require("./config/database");

async function findRider() {
    try {
        const rider = await prisma.riderProfile.findFirst({
            where: {
                user: {
                    email: "rider@example.com"
                }
            },
            include: {
                user: {
                    select: {
                        email: true
                    }
                }
            }
        });

        console.log("RIDER PROFILE:");
        console.log(JSON.stringify(rider, null, 2));

    } catch (error) {
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

findRider();