// ============================================================
//  ORDER SERVICE — Place Orders, Track Status
// ============================================================
const express = require("express");
const mongoose = require("mongoose");
const Redis = require("ioredis");
const axios = require("axios");

const app = express();
app.use(express.json());

const PORT      = process.env.PORT      || 3003;
const MONGO_URI = process.env.MONGO_URI || "mongodb://mongo-orders:27017/ordersdb";
const REDIS_URL = process.env.REDIS_URL || "redis://redis:6379";

const RESTAURANT_SVC = process.env.RESTAURANT_SERVICE_URL || "http://restaurant-service:3002";

// ── Connections ───────────────────────────────────────────────
mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ Order Service connected to MongoDB"))
  .catch((err) => { console.error(err); process.exit(1); });

const publisher = new Redis(REDIS_URL);
publisher.on("connect", () => console.log("✅ Order Service connected to Redis"));

// ── Order Schema ──────────────────────────────────────────────
const orderItemSchema = new mongoose.Schema({
  menuItemId:  String,
  name:        String,
  price:       Number,
  quantity:    { type: Number, min: 1 },
  subtotal:    Number,
});

const orderSchema = new mongoose.Schema({
  userId:        { type: String, required: true },
  restaurantId:  { type: String, required: true },
  restaurantName:String,
  items:         [orderItemSchema],
  deliveryAddress: {
    street:  String,
    city:    String,
    pincode: String,
    lat:     Number,
    lng:     Number,
  },
  status: {
    type: String,
    enum: ["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"],
    default: "PENDING",
  },
  subtotal:      Number,
  deliveryFee:   { type: Number, default: 40 },
  taxes:         Number,
  totalAmount:   Number,
  paymentMethod: { type: String, enum: ["COD", "CARD", "UPI"], default: "COD" },
  paymentStatus: { type: String, enum: ["PENDING", "PAID", "FAILED", "REFUNDED"], default: "PENDING" },
  estimatedDelivery: Date,
  statusHistory: [{ status: String, timestamp: { type: Date, default: Date.now }, note: String }],
  specialInstructions: String,
}, { timestamps: true });

const Order = mongoose.model("Order", orderSchema);

// ── Helpers ───────────────────────────────────────────────────
function calcTotals(items) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const taxes    = Math.round(subtotal * 0.05 * 100) / 100; // 5% GST
  const deliveryFee = 40;
  return { subtotal, taxes, deliveryFee, totalAmount: subtotal + taxes + deliveryFee };
}

async function publishEvent(event, data) {
  try {
    await publisher.publish("food-orders", JSON.stringify({ event, data, timestamp: new Date() }));
    console.log(`📢 Published event: ${event}`);
  } catch (err) {
    console.error("Redis publish error:", err.message);
  }
}

// ── Routes ────────────────────────────────────────────────────
app.get("/health", (_, res) => res.json({ status: "ok", service: "order-service" }));

// Place order
app.post("/api/orders", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"];
    const { restaurantId, items, deliveryAddress, paymentMethod, specialInstructions } = req.body;

    if (!items || items.length === 0) return res.status(400).json({ error: "No items in order" });

    // Enrich items with subtotals
    const enrichedItems = items.map((item) => ({
      ...item,
      subtotal: item.price * item.quantity,
    }));

    const { subtotal, taxes, deliveryFee, totalAmount } = calcTotals(enrichedItems);

    const estimatedDelivery = new Date(Date.now() + 45 * 60 * 1000); // +45 mins

    const order = await Order.create({
      userId, restaurantId, items: enrichedItems, deliveryAddress,
      subtotal, taxes, deliveryFee, totalAmount,
      paymentMethod: paymentMethod || "COD",
      estimatedDelivery, specialInstructions,
      statusHistory: [{ status: "PENDING", note: "Order placed" }],
    });

    // Notify other services
    await publishEvent("order.created", {
      orderId: order._id, userId, restaurantId,
      totalAmount, items: enrichedItems,
    });

    res.status(201).json({ message: "Order placed successfully", order });
  } catch (err) {
    res.status(500).json({ error: "Failed to place order", details: err.message });
  }
});

// Get user orders
app.get("/api/orders", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"];
    const { status, page = 1, limit = 10 } = req.query;
    const query = { userId };
    if (status) query.status = status;

    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Order.countDocuments(query);
    res.json({ orders, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single order
app.get("/api/orders/:id", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"];
    const order  = await Order.findOne({ _id: req.params.id, userId });
    if (!order) return res.status(404).json({ error: "Order not found" });
    res.json({ order });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update order status (restaurant / delivery / admin)
app.patch("/api/orders/:id/status", async (req, res) => {
  try {
    const { status, note } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: "Order not found" });

    order.status = status;
    order.statusHistory.push({ status, note: note || `Status updated to ${status}` });
    await order.save();

    await publishEvent(`order.${status.toLowerCase()}`, {
      orderId: order._id,
      userId:  order.userId,
      status,
    });

    res.json({ order });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cancel order
app.patch("/api/orders/:id/cancel", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"];
    const order  = await Order.findOne({ _id: req.params.id, userId });
    if (!order) return res.status(404).json({ error: "Order not found" });

    const cancellableStatuses = ["PENDING", "ACCEPTED"];
    if (!cancellableStatuses.includes(order.status)) {
      return res.status(400).json({ error: "Order cannot be cancelled at this stage" });
    }

    order.status = "CANCELLED";
    order.statusHistory.push({ status: "CANCELLED", note: req.body.reason || "Cancelled by user" });
    await order.save();

    await publishEvent("order.cancelled", { orderId: order._id, userId });
    res.json({ message: "Order cancelled", order });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Restaurant dashboard: orders for a restaurant
app.get("/api/orders/restaurant/:restaurantId", async (req, res) => {
  try {
    const orders = await Order.find({ restaurantId: req.params.restaurantId })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => console.log(`📦 Order Service running on port ${PORT}`));
