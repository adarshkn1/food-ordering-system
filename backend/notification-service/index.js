// ============================================================
//  NOTIFICATION SERVICE — Email, SMS, WebSocket Push
// ============================================================
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const Redis = require("ioredis");
const nodemailer = require("nodemailer");
const Queue = require("bull");

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, { cors: { origin: "*" } });
app.use(express.json());

const PORT      = process.env.PORT      || 3005;
const REDIS_URL = process.env.REDIS_URL || "redis://redis:6379";

// ── Email transporter (configure with real SMTP in prod) ──────
const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST || "smtp.ethereal.email",
  port:   587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER || "test@ethereal.email",
    pass: process.env.SMTP_PASS || "testpassword",
  },
});

// ── Bull Queues ───────────────────────────────────────────────
const emailQueue = new Queue("email-notifications", REDIS_URL);
const smsQueue   = new Queue("sms-notifications",   REDIS_URL);

// ── Redis Subscriber ──────────────────────────────────────────
const subscriber = new Redis(REDIS_URL);
subscriber.subscribe("food-orders", () =>
  console.log("📡 Notification Service subscribed to food-orders channel")
);

// ── Notification Templates ────────────────────────────────────
const templates = {
  "order.created": (data) => ({
    subject: `🎉 Order Confirmed! #${data.orderId?.slice(-8).toUpperCase()}`,
    html: `
      <div style="font-family:Arial;max-width:600px;margin:0 auto">
        <h2 style="color:#e53e3e">Your order is confirmed! 🍔</h2>
        <p>We've received your order and the restaurant is being notified.</p>
        <div style="background:#f7fafc;padding:16px;border-radius:8px">
          <strong>Order ID:</strong> #${data.orderId?.slice(-8).toUpperCase()}<br/>
          <strong>Total:</strong> ₹${data.totalAmount}<br/>
          <strong>Estimated Delivery:</strong> ~45 minutes
        </div>
        <p>Track your order in the app!</p>
      </div>`,
  }),
  "order.accepted": (data) => ({
    subject: `✅ Restaurant accepted your order!`,
    html: `<p>Great news! The restaurant has accepted your order and will start preparing it soon.</p>`,
  }),
  "order.preparing": (data) => ({
    subject: `👨‍🍳 Your food is being prepared!`,
    html: `<p>Your order is now being prepared. Sit tight!</p>`,
  }),
  "order.out_for_delivery": (data) => ({
    subject: `🚴 Your order is on the way!`,
    html: `<p>Your delivery partner has picked up your order and is heading your way!</p>`,
  }),
  "order.delivered": (data) => ({
    subject: `✅ Order Delivered! How was it?`,
    html: `<p>Your order has been delivered! We hope you enjoy your meal. Please rate your experience.</p>`,
  }),
  "order.cancelled": (data) => ({
    subject: `❌ Order Cancelled`,
    html: `<p>Your order has been cancelled. If you paid online, a refund will be processed in 5-7 days.</p>`,
  }),
};

// ── Event Handler ─────────────────────────────────────────────
subscriber.on("message", async (channel, message) => {
  try {
    const { event, data } = JSON.parse(message);
    console.log(`📬 Notification triggered: ${event}`);

    // Push WebSocket notification to connected clients
    io.to(`user_${data.userId}`).emit("order_notification", {
      event, data, timestamp: new Date(),
      message: getStatusMessage(event),
    });

    // Queue email notification
    if (templates[event] && data.userEmail) {
      emailQueue.add({ event, data });
    }

    // Queue SMS notification
    if (data.userPhone) {
      smsQueue.add({ event, data });
    }
  } catch (err) {
    console.error("Notification processing error:", err.message);
  }
});

function getStatusMessage(event) {
  const messages = {
    "order.created":          "Order confirmed! Restaurant notified.",
    "order.accepted":         "Restaurant accepted your order!",
    "order.preparing":        "Your food is being prepared 👨‍🍳",
    "order.ready":            "Order is ready for pickup!",
    "order.out_for_delivery": "Your order is on the way! 🚴",
    "order.delivered":        "Order delivered! Enjoy your meal 🎉",
    "order.cancelled":        "Your order has been cancelled.",
    "delivery.assigned":      "Delivery partner assigned!",
  };
  return messages[event] || "Order status updated";
}

// ── Email Queue Processor ─────────────────────────────────────
emailQueue.process(async (job) => {
  const { event, data } = job.data;
  const template = templates[event]?.(data);
  if (!template || !data.userEmail) return;

  try {
    await transporter.sendMail({
      from:    `"FoodExpress" <noreply@foodexpress.com>`,
      to:      data.userEmail,
      subject: template.subject,
      html:    template.html,
    });
    console.log(`📧 Email sent for event: ${event}`);
  } catch (err) {
    console.error(`Email failed:`, err.message);
    throw err; // Bull will retry
  }
});

// ── SMS Queue Processor (mock) ────────────────────────────────
smsQueue.process(async (job) => {
  const { event, data } = job.data;
  // Twilio integration would go here
  console.log(`📱 SMS mock sent to ${data.userPhone} for event: ${event}`);
});

// ── WebSocket ─────────────────────────────────────────────────
io.on("connection", (socket) => {
  socket.on("join_user_room", (userId) => {
    socket.join(`user_${userId}`);
    console.log(`User ${userId} joined notification room`);
  });

  socket.on("disconnect", () => {});
});

// ── REST Routes ───────────────────────────────────────────────
app.get("/health", (_, res) => res.json({ status: "ok", service: "notification-service" }));

// Manual notification trigger (internal use)
app.post("/api/notifications/send", async (req, res) => {
  try {
    const { userId, event, data, message } = req.body;
    io.to(`user_${userId}`).emit("order_notification", { event, data, message, timestamp: new Date() });
    res.json({ sent: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

server.listen(PORT, () => console.log(`🔔 Notification Service running on port ${PORT}`));
