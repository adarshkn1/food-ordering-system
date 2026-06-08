# 🍔 Online Food Ordering System

A production-ready microservices food ordering platform built with Node.js, React, and Docker.

---

## Architecture

```
Browser
  │
  │ :80
  ▼
┌─────────────┐
│   Frontend  │  React + Vite + Tailwind
│  (Nginx)    │
└──────┬──────┘
       │ /api/*  →  :3000
       ▼
┌─────────────────────────────────────────────────────┐
│                   API Gateway                        │
│   JWT Auth  │  Rate Limiting  │  Reverse Proxy       │
└──┬──────┬──────────┬──────────┬──────────┬──────────┘
   │      │          │          │          │
   ▼      ▼          ▼          ▼          ▼
:3001  :3002       :3003      :3004      :3005
User  Restaurant   Order    Delivery  Notification
Svc     Svc        Svc       Svc        Svc
 │       │          │          │          │
MongoDB PostgreSQL MongoDB  MongoDB     Redis
                   Redis    Redis     (Bull Queue)
                      │        │
                      └────────┘
                     Redis Pub/Sub
                   (event messaging)
```

---

## Microservices

| Service | Port | Database | Responsibility |
|---------|------|----------|----------------|
| API Gateway | 3000 | — | Auth, routing, rate limiting |
| User Service | 3001 | MongoDB | Register, login, profiles |
| Restaurant Service | 3002 | PostgreSQL | Restaurants, menus, items |
| Order Service | 3003 | MongoDB + Redis | Place & manage orders |
| Delivery Tracking | 3004 | MongoDB + Redis | Driver location (Socket.io) |
| Notification Service | 3005 | Redis | Email, SMS, WebSocket push |
| Frontend | 80 | — | React SPA |

---

## Prerequisites

Make sure these are installed on your machine:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (v24+)
- [Docker Compose](https://docs.docker.com/compose/) (included with Docker Desktop)
- Git

Check your versions:
```bash
docker --version        # Docker version 24.x.x
docker compose version  # Docker Compose version v2.x.x
```

---

## Step-by-Step Setup

### Step 1 — Clone / Download the project

```bash
git clone https://github.com/yourname/food-ordering-system.git
cd food-ordering-system
```

### Step 2 — Create your .env file

```bash
cp .env.example .env
```

For local testing the defaults work fine. For real emails, create a free
account at https://ethereal.email and paste the credentials.

### Step 3 — Build and start all containers

```bash
docker-compose up --build
```

This will:
1. Pull base images (node:20-alpine, mongo:7, postgres:16, redis:7, nginx)
2. Build Docker images for all 6 backend services + frontend
3. Start all containers in the correct dependency order
4. Run database health checks before starting services
5. Seed the restaurant database with sample data on first run

First build takes ~3–5 minutes. Subsequent starts are much faster.

### Step 4 — Verify everything is running

```bash
docker-compose ps
```

You should see all containers with status `Up (healthy)`:

```
NAME                   STATUS
frontend               Up (healthy)
api-gateway            Up (healthy)
user-service           Up (healthy)
restaurant-service     Up (healthy)
order-service          Up (healthy)
delivery-service       Up (healthy)
notification-service   Up (healthy)
mongo-users            Up (healthy)
mongo-orders           Up (healthy)
mongo-delivery         Up (healthy)
postgres               Up (healthy)
redis                  Up (healthy)
```

### Step 5 — Open the app

| URL | What |
|-----|------|
| http://localhost | Frontend (React app) |
| http://localhost:3000/health | API Gateway health check |
| http://localhost:3000/api/restaurants | Restaurant list (JSON) |

---

## API Endpoints

All requests go through the API Gateway on port **3000**.

### Auth (Public — no token needed)
```
POST /api/users/register   { name, email, password, phone }
POST /api/users/login      { email, password }
GET  /api/restaurants      → list all restaurants
GET  /api/restaurants/:id/menu
```

### Protected (require Authorization: Bearer <token>)
```
GET    /api/users/profile
PUT    /api/users/profile
POST   /api/users/addresses

POST   /api/orders               → place order
GET    /api/orders               → my orders
GET    /api/orders/:id
PATCH  /api/orders/:id/status    { status }
PATCH  /api/orders/:id/cancel

GET    /api/delivery/:orderId
PATCH  /api/delivery/:orderId/status
```

### Quick Test with curl
```bash
# Register
curl -X POST http://localhost:3000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"test123","phone":"9876543210"}'

# Login → copy the token from response
curl -X POST http://localhost:3000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}'

# Browse restaurants (no token needed)
curl http://localhost:3000/api/restaurants

# Place an order (replace TOKEN and restaurantId)
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN" \
  -d '{
    "restaurantId": "RESTAURANT_ID",
    "items": [{"menuItemId":"i1","name":"Paneer Tikka","price":220,"quantity":2}],
    "deliveryAddress": {"street":"12 MG Road","city":"Bengaluru","pincode":"560001"},
    "paymentMethod": "COD"
  }'
```

---

## Docker Commands Reference

```bash
# Start all services (foreground — see all logs)
docker-compose up --build

# Start in background
docker-compose up --build -d

# View logs for a specific service
docker-compose logs -f order-service
docker-compose logs -f api-gateway

# View logs for all services
docker-compose logs -f

# Restart a single service (after code change)
docker-compose up --build -d order-service

# Stop all containers (keep data volumes)
docker-compose down

# Stop all containers AND delete all data volumes (clean slate)
docker-compose down -v

# Shell into a running container
docker exec -it order-service sh
docker exec -it mongo-orders mongosh ordersdb

# Check resource usage
docker stats

# Rebuild only one service image
docker-compose build user-service
```

---

## Project Structure

```
food-ordering-system/
│
├── docker-compose.yml          ← All services wired together
├── .env.example                ← Environment variable template
│
├── backend/
│   ├── api-gateway/
│   │   ├── index.js            ← JWT auth + reverse proxy
│   │   ├── package.json
│   │   └── Dockerfile
│   │
│   ├── user-service/
│   │   ├── index.js            ← Register, login, profiles (MongoDB)
│   │   ├── package.json
│   │   └── Dockerfile
│   │
│   ├── restaurant-service/
│   │   ├── index.js            ← Restaurants, menus (PostgreSQL)
│   │   ├── package.json
│   │   └── Dockerfile
│   │
│   ├── order-service/
│   │   ├── index.js            ← Orders + Redis pub/sub events
│   │   ├── package.json
│   │   └── Dockerfile
│   │
│   ├── delivery-service/
│   │   ├── index.js            ← Real-time tracking via Socket.io
│   │   ├── package.json
│   │   └── Dockerfile
│   │
│   └── notification-service/
│       ├── index.js            ← Email/SMS/WS push via Bull queues
│       ├── package.json
│       └── Dockerfile
│
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── context/
    │   │   ├── AuthContext.jsx  ← Global user state + JWT
    │   │   └── CartContext.jsx  ← Shopping cart state
    │   ├── pages/
    │   │   ├── HomePage.jsx     ← Restaurant listing
    │   │   ├── RestaurantPage.jsx ← Menu + add to cart
    │   │   ├── OrdersPage.jsx   ← Order history
    │   │   ├── TrackOrderPage.jsx ← Real-time tracking
    │   │   ├── LoginPage.jsx
    │   │   └── RegisterPage.jsx
    │   ├── components/
    │   │   ├── Navbar.jsx
    │   │   ├── CartSidebar.jsx  ← Cart + 3-step checkout
    │   │   └── Toast.jsx
    │   └── services/
    │       └── api.js           ← Axios instance
    ├── Dockerfile               ← Multi-stage: Vite build → Nginx
    ├── nginx.conf               ← SPA routing config
    ├── package.json
    └── vite.config.js
```

---

## Event Flow (How Services Talk)

```
User places order
      │
      ▼
Order Service  ──publishes──▶  Redis Channel "food-orders"
                                      │
                    ┌─────────────────┼────────────────────┐
                    ▼                 ▼                     ▼
           Delivery Service    Notification Svc      (future services)
           (listens for        (sends email/SMS/
            order.ready →       WebSocket push
            assigns driver)     to user)
```

---

## Troubleshooting

**Port 80 already in use?**
```bash
# Change frontend port in docker-compose.yml
ports:
  - "8080:80"   # access at http://localhost:8080
```

**Port 3000 already in use?**
```bash
ports:
  - "3001:3000"  # for api-gateway, access at http://localhost:3001
```

**Container keeps restarting?**
```bash
docker-compose logs user-service   # check error messages
```

**Reset everything and start fresh?**
```bash
docker-compose down -v --remove-orphans
docker-compose up --build
```

**MongoDB connection refused?**
The services wait for DB health checks. If they fail, check:
```bash
docker-compose logs mongo-users
```

---

## Production Checklist

- [ ] Change `JWT_SECRET` to a strong random value
- [ ] Set real SMTP credentials in `.env`
- [ ] Use Docker secrets or a secrets manager (not plain env vars)
- [ ] Add SSL/TLS termination (Nginx reverse proxy or Cloudflare)
- [ ] Use MongoDB Atlas or managed PostgreSQL instead of containers
- [ ] Enable Redis persistence / use Redis Cloud
- [ ] Set up log aggregation (ELK stack or Grafana Loki)
- [ ] Add container resource limits (`mem_limit`, `cpus`)
- [ ] Configure backup cron jobs for database volumes
