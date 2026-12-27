# Tomato Live 🍅

### Real-Time Food Delivery Dispatch and Tracking System

Tomato Live is a backend application designed to manage food delivery orders, restaurant operations, rider assignment, payment verification, and real-time order tracking.

## 🚀 Features

- **User Authentication:** Registration and login using JWT authentication.
- **Role-Based Access:** Customer, restaurant, rider, and admin roles.
- **Order Management:** Create orders and manage order status transitions.
- **Idempotency:** Prevent duplicate order creation using idempotency keys.
- **Payment Verification:** Verify payment webhook signatures using HMAC-SHA256.
- **Rider Management:** Update rider locations and manage delivery offers.
- **Smart Dispatch:** Find available nearby riders using Redis GEO.
- **Background Jobs:** Process dispatch tasks using BullMQ.
- **Live Tracking:** Receive order and rider updates using Server-Sent Events (SSE).
- **Support API:** Answer order-related questions using stored order information.
- **API Documentation:** Interactive Swagger documentation.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | REST API |
| PostgreSQL | Database |
| Prisma ORM | Database access |
| Upstash Redis | Location and caching support |
| BullMQ | Background job processing |
| JWT | Authentication |
| bcryptjs | Password hashing |
| Server-Sent Events | Real-time tracking |
| Swagger | API documentation |

## 📁 Project Structure

```text
tomato-live/
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── src/
│   ├── config/
│   ├── controllers/
│   ├── docs/
│   ├── middleware/
│   ├── routes/
│   ├── workers/
│   └── server.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Navina-22/tomato-live-.git
cd tomato-live-
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root using `.env.example` as a reference.

Configure your own PostgreSQL database, JWT secret, and Redis connection.

Never commit your actual `.env` file.

### 4. Generate Prisma Client

```bash
npx prisma generate
```

### 5. Apply database migrations

```bash
npx prisma migrate deploy
```

### 6. Start the application

Development:

```bash
npm run dev
```

Production:

```bash
npm start
```

The application runs on the port configured in your environment variables (default: 5000).

## 📚 API Documentation

After starting the server, open:

`http://localhost:5000/docs`

Swagger UI provides interactive API documentation.

## 🔗 Main API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | User login |
| POST | `/api/orders` | Create an order |
| GET | `/api/orders/:id` | Get order details |
| POST | `/api/orders/:id/status` | Update order status |
| GET | `/api/orders/:id/track` | Live order tracking |
| POST | `/api/riders/:id/location` | Update rider location |
| GET | `/api/riders/:id/offers` | Get rider offers |
| POST | `/api/riders/:id/offers/:offerId/accept` | Accept delivery offer |
| POST | `/api/payments/webhook` | Payment webhook |
| POST | `/api/eval/actors` | Create evaluation actors |
| POST | `/api/support/ask` | Ask order-related questions |

## 🔄 Order Workflow

```text
PLACED
   ↓
ACCEPTED
   ↓
READY
   ↓
PICKED_UP
   ↓
DELIVERED
```

Payment verification is required before order acceptance.

## 🔐 Security

- JWT-based authentication.
- Password hashing.
- Role-based authorization.
- Payment webhook signature verification.
- Request validation.
- Environment-based configuration.
- Sensitive files excluded through `.gitignore`.

## 👩‍💻 Developer

**Navina A. S.**

B.Tech Information Technology

Sona College of Technology

GitHub: https://github.com/Navina-22

## 📌 Project Purpose

Developed as part of the AccioJob India AI Open Round 2 project challenge.

