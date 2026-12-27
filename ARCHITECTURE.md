# Tomato Live — System Architecture

## 1. Overview

Tomato Live is a backend-based food delivery dispatch and tracking system. It connects customers, restaurants, and delivery riders through REST APIs and real-time updates.

The system uses Node.js, Express.js, PostgreSQL, Prisma ORM, Redis, BullMQ, and Server-Sent Events.

## 2. Architecture Components

### Client Layer
- Customers create orders and track deliveries.
- Restaurants manage order status.
- Riders update their locations and accept delivery offers.

### API Layer
Express.js handles incoming HTTP requests and routes them to the appropriate controllers.

### Authentication and Authorization
- JWT is used to authenticate users.
- bcryptjs hashes passwords.
- Role-based middleware controls access for customers, restaurants, riders, and admins.

### Database Layer
PostgreSQL stores:
- User accounts
- Restaurants
- Rider profiles
- Orders
- Payments
- Rider offers
- Rider locations
- Idempotency records
- Payment webhook events

Prisma ORM handles database queries and transactions.

### Redis Layer
Redis is used for:
- Geographical rider location searches.
- Finding nearby available riders.
- Supporting background job processing through BullMQ.

### Background Processing
BullMQ manages asynchronous dispatch jobs. A worker processes READY orders and searches for eligible nearby riders.

### Real-Time Tracking
Server-Sent Events (SSE) deliver order status and rider location updates to connected clients.

## 3. Order Processing Flow

1. A customer creates an order.
2. The API validates the request and idempotency key.
3. The order and pending payment record are stored in PostgreSQL.
4. A payment webhook verifies the payment signature.
5. Once payment succeeds, the restaurant can accept the order.
6. The restaurant marks the order READY.
7. A background job is added to the dispatch queue.
8. The dispatch process searches Redis for nearby available riders.
9. Eligible riders receive delivery offers.
10. A rider accepts an offer.
11. The order is assigned to the rider.
12. Rider location and order status updates are sent through SSE.
13. The order progresses to DELIVERED.

## 4. Order Status Lifecycle

```text
PLACED
   |
   v
ACCEPTED
   |
   v
READY
   |
   v
PICKED_UP
   |
   v
DELIVERED
```

The application also supports order cancellation according to its implemented rules.

## 5. Payment Verification

The payment webhook uses HMAC-SHA256 signature verification.

The application:
- Validates the timestamp.
- Verifies the signature against the raw request body.
- Checks the payment amount against the stored order.
- Prevents duplicate webhook event processing.
- Updates payment status after successful verification.

## 6. Rider Dispatch

The dispatch process:
- Finds READY orders that have successful payments.
- Searches for nearby riders using Redis GEO.
- Checks rider availability and recent activity.
- Checks rider delivery capacity.
- Creates time-limited delivery offers.
- Assigns an order when a rider accepts an eligible offer.

## 7. Real-Time Tracking

The tracking API uses Server-Sent Events.

Connected clients can receive:
- Initial order status.
- Rider assignment updates.
- Rider location updates.
- Order status changes.

Endpoint:

`GET /api/orders/:id/track`

## 8. Support API

The support endpoint retrieves actual order information from PostgreSQL and uses that information to answer customer questions about order status, payment, rider details, and possible delays.

Endpoint:

`POST /api/support/ask`

## 9. Technology Stack

| Component | Technology |
|---|---|
| Runtime | Node.js |
| Backend | Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Cache and GEO | Upstash Redis |
| Job Queue | BullMQ |
| Authentication | JWT |
| Password Security | bcryptjs |
| Real-Time Communication | SSE |
| API Documentation | Swagger |

## 10. Future Improvements

- Distributed real-time event handling.
- More comprehensive automated testing.
- Advanced rider batching and route optimization.
- Improved monitoring and production logging.
- AI-powered customer support with natural-language understanding.

