# 🍔 Online Food Ordering System — Architecture & Workflow

## System Overview

```
                        ┌─────────────────────────────────────────────────────────────────────┐
                        │                        CLIENT (Browser / Mobile)                     │
                        └───────────────────────────────┬─────────────────────────────────────┘
                                                        │ HTTPS
                                                        ▼
                        ┌─────────────────────────────────────────────────────────────────────┐
                        │                    NGINX INGRESS (Kubernetes)                        │
                        │              Routes: /api/users, /api/orders, etc.                   │
                        └───────────────────────────────┬─────────────────────────────────────┘
                                                        │
                                                        ▼
                        ┌─────────────────────────────────────────────────────────────────────┐
                        │                         API GATEWAY (Node.js)                        │
                        │        Auth Middleware → Rate Limiting → Request Routing              │
                        └──────┬────────────┬───────────┬──────────────┬───────────────────────┘
                               │            │           │              │
               ┌───────────────▼──┐  ┌──────▼────┐  ┌──▼──────────┐ ┌▼─────────────────┐
               │   User Service   │  │Restaurant │  │Order Service│ │Delivery Tracking  │
               │   (Node+Mongo)   │  │ Service   │  │(Node+Mongo) │ │   (Node+Mongo)    │
               │  Port: 3001      │  │(Node+PG)  │  │Port: 3003   │ │  Port: 3004       │
               └───────┬──────────┘  │Port: 3002 │  └──────┬──────┘ └──────┬────────────┘
                       │             └─────┬─────┘         │               │
                       │                   │               │               │
                       └───────────────────┴───────────────┴───────────────┘
                                                        │
                                          ┌─────────────▼────────────┐
                                          │  Message Broker (Redis    │
                                          │  Pub/Sub + Bull Queue)    │
                                          └─────────────┬────────────┘
                                                        │
                                          ┌─────────────▼────────────┐
                                          │  Notification Service     │
                                          │  (Email + SMS + WS Push)  │
                                          └──────────────────────────┘
```

---

## Microservices Breakdown

| Service | Language | Database | Port | Responsibility |
|---------|----------|----------|------|----------------|
| API Gateway | Node.js | — | 3000 | Auth, routing, rate limiting |
| User Service | Node.js | MongoDB | 3001 | Register, login, profiles |
| Restaurant Service | Node.js | PostgreSQL | 3002 | Menus, restaurants, items |
| Order Service | Node.js | MongoDB | 3003 | Place orders, payment |
| Delivery Tracking | Node.js | MongoDB | 3004 | Driver location, status |
| Notification Service | Node.js | Redis | 3005 | Email, SMS, WebSocket push |
| Frontend | React | — | 80 | UI for users |

---

## Step-by-Step Workflow

### Step 1 — User Registration & Login
1. User hits `POST /api/users/register` via API Gateway
2. User Service hashes password (bcrypt), stores in MongoDB
3. JWT token returned; stored in browser localStorage
4. All subsequent requests carry `Authorization: Bearer <token>`

### Step 2 — Browse Restaurants & Menu
1. `GET /api/restaurants` — lists restaurants from PostgreSQL
2. `GET /api/restaurants/:id/menu` — returns menu items
3. Frontend renders items; user adds to cart (React state)

### Step 3 — Place Order
1. User clicks "Place Order" → `POST /api/orders`
2. Order Service creates order (status: `PENDING`) in MongoDB
3. Publishes event `order.created` to Redis channel
4. Restaurant Service subscribes → notifies restaurant dashboard
5. Notification Service fires confirmation email/SMS to user

### Step 4 — Restaurant Accepts & Prepares
1. Restaurant confirms via dashboard → `PATCH /api/orders/:id/accept`
2. Order status → `ACCEPTED` → `PREPARING`
3. Event published: `order.preparing` → Notification Service pushes WS update to user

### Step 5 — Delivery Assignment
1. When order is `READY`, Delivery Tracking Service assigns a driver
2. Driver location streamed via WebSocket every 5 seconds
3. Order status → `OUT_FOR_DELIVERY`

### Step 6 — Delivery Completion
1. Driver marks delivered → `PATCH /api/delivery/:id/complete`
2. Order status → `DELIVERED`
3. Final notification sent to user

---

## Technology Stack

```
Frontend:     React 18 + Vite + TailwindCSS + Socket.io-client
API Gateway:  Node.js + Express + JWT + http-proxy-middleware
User Service: Node.js + Express + MongoDB + Mongoose + bcrypt
Restaurant:   Node.js + Express + PostgreSQL + Sequelize
Order:        Node.js + Express + MongoDB + Redis pub/sub
Delivery:     Node.js + Express + MongoDB + Socket.io (real-time)
Notification: Node.js + Nodemailer + Twilio + Bull Queue
Containers:   Docker + Docker Compose
Orchestration:Kubernetes (Deployments, Services, Ingress, ConfigMaps)
```
