// ============================================================
//  API GATEWAY — Routes all traffic, validates JWT
// ============================================================
const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const cors = require("cors");
const morgan = require("morgan");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "food_order_super_secret_2024";

// ── Service URLs (from env / K8s DNS) ────────────────────────
const SERVICES = {
  users:        process.env.USER_SERVICE_URL        || "http://user-service:3001",
  restaurants:  process.env.RESTAURANT_SERVICE_URL  || "http://restaurant-service:3002",
  orders:       process.env.ORDER_SERVICE_URL       || "http://order-service:3003",
  delivery:     process.env.DELIVERY_SERVICE_URL    || "http://delivery-service:3004",
  notifications:process.env.NOTIFICATION_SERVICE_URL|| "http://notification-service:3005",
};

// ── Middleware ────────────────────────────────────────────────
app.use(cors({ origin: "*", credentials: true }));
app.use(morgan("combined"));
app.use(express.json());

// Global rate limiter
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200 });
app.use(limiter);

// ── Health check ──────────────────────────────────────────────
app.get("/health", (req, res) => res.json({ status: "ok", gateway: "v1" }));

// ── Auth Middleware ───────────────────────────────────────────
const PUBLIC_ROUTES = [
  { path: "/api/users/register", method: "POST" },
  { path: "/api/users/login",    method: "POST" },
  { path: "/api/restaurants",    method: "GET"  },
];

function authMiddleware(req, res, next) {
  const isPublic = PUBLIC_ROUTES.some(
    (r) => req.path.startsWith(r.path) && (r.method === req.method || r.method === "*")
  );
  if (isPublic) return next();

  const authHeader = req.headers["authorization"];
  if (!authHeader) return res.status(401).json({ error: "No token provided" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.headers["x-user-id"]   = decoded.userId;
    req.headers["x-user-role"] = decoded.role;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

app.use(authMiddleware);

// ── Proxy Routes ──────────────────────────────────────────────
function proxy(target) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    on: {
      error: (err, req, res) => {
        console.error(`Proxy error → ${target}:`, err.message);
        res.status(502).json({ error: "Service unavailable", service: target });
      },
    },
  });
}

app.use("/api/users",         proxy(SERVICES.users));
app.use("/api/restaurants",   proxy(SERVICES.restaurants));
app.use("/api/orders",        proxy(SERVICES.orders));
app.use("/api/delivery",      proxy(SERVICES.delivery));
app.use("/api/notifications", proxy(SERVICES.notifications));

// ── 404 fallback ──────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: "Route not found" }));

app.listen(PORT, () => console.log(`🚀 API Gateway running on port ${PORT}`));
