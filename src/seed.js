const prisma = require("./config/database");
const bcrypt = require("bcryptjs");

async function main() {
    const hashedPassword = await bcrypt.hash("Restaurant@123", 10);

    const user = await prisma.user.upsert({
        where: { email: "restaurant@example.com" },
        update: {},
        create: {
            name: "Tomato Restaurant",
            email: "restaurant@example.com",
            password: hashedPassword,
            role: "RESTAURANT"
        }
    });

    const restaurant = await prisma.restaurant.upsert({
        where: { ownerId: user.id },
        update: {},
        create: {
            name: "Tomato Restaurant",
            address: "Chennai, Tamil Nadu",
            latitude: 13.0827,
            longitude: 80.2707,
            ownerId: user.id
        }
    });

    console.log("Restaurant created:", restaurant.id);
}

main()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });