const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const Redis = require("ioredis");

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, { cors: { origin: "*" } });

app.use(express.json());

const PORT      = process.env.PORT      || 3004;
const MONGO_URI = process.env.MONGO_URI || "mongodb://mongo-delivery:27017/deliverydb";
const REDIS_URL = process.env.REDIS_URL || "redis://redis:6379";

// ── Connections ───────────────────────────────────────────────
mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ Delivery Service connected to MongoDB"))
  .catch(console.error);

const subscriber = new Redis(REDIS_URL);
const publisher  = new Redis(REDIS_URL);

// ── Schemas ───────────────────────────────────────────────────
const deliverySchema = new mongoose.Schema({
  orderId:      { type: String, required: true, unique: true },
  driverId:     String,
  driverName:   String,
  driverPhone:  String,
  driverRating: { type: Number, default: 4.5 },
  status: {
    type: String,
    enum: ["ASSIGNED", "PICKED_UP", "EN_ROUTE", "DELIVERED"],
    default: "ASSIGNED",
  },
  currentLocation: {
    lat: Number,
    lng: Number,
    updatedAt: { type: Date, default: Date.now },
  },
  restaurantLocation: { lat: Number, lng: Number },
  customerLocation:   { lat: Number, lng: Number },
  locationHistory: [{
    lat: Number, lng: Number, timestamp: { type: Date, default: Date.now }
  }],
  estimatedArrival: Date,
  pickedUpAt:  Date,
  deliveredAt: Date,
}, { timestamps: true });

const Delivery = mongoose.model("Delivery", deliverySchema);

// ── Subscribe to order events ─────────────────────────────────
subscriber.subscribe("food-orders", () =>
  console.log("📡 Delivery Service subscribed to food-orders channel")
);

subscriber.on("message", async (channel, message) => {
  const { event, data } = JSON.parse(message);

  if (event === "order.ready") {
    // Auto-assign a mock driver when order is ready
    const drivers = [
      { id: "driver-1", name: "Ravi Kumar",  phone: "9876543210", rating: 4.8 },
      { id: "driver-2", name: "Suresh Babu", phone: "9876543211", rating: 4.6 },
      { id: "driver-3", name: "Priya Nair",  phone: "9876543212", rating: 4.9 },
    ];
    const driver = drivers[Math.floor(Math.random() * drivers.length)];

    await Delivery.create({
      orderId:    data.orderId,
      driverId:   driver.id,
      driverName: driver.name,
      driverPhone:driver.phone,
      driverRating: driver.rating,
      estimatedArrival: new Date(Date.now() + 25 * 60 * 1000),
      currentLocation: { lat: 12.9716, lng: 77.5946 }, // Bengaluru mock
    });

    console.log(`🚴 Driver ${driver.name} assigned to order ${data.orderId}`);
    await publisher.publish("food-orders", JSON.stringify({
      event: "delivery.assigned",
      data: { orderId: data.orderId, driver },
    }));
  }
});

// ── WebSocket: real-time location ─────────────────────────────
io.on("connection", (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);

  // Client joins a room for specific order tracking
  socket.on("track_order", async (orderId) => {
    socket.join(`order_${orderId}`);
    const delivery = await Delivery.findOne({ orderId });
    if (delivery) socket.emit("delivery_update", delivery);
  });

  // Driver sends location update
  socket.on("driver_location", async ({ orderId, lat, lng }) => {
    await Delivery.updateOne(
      { orderId },
      {
        currentLocation: { lat, lng, updatedAt: new Date() },
        $push: { locationHistory: { lat, lng } },
      }
    );
    io.to(`order_${orderId}`).emit("location_update", { lat, lng, timestamp: new Date() });
  });

  socket.on("disconnect", () => console.log(`❌ Client disconnected: ${socket.id}`));
});

// ── REST Routes ───────────────────────────────────────────────
app.get("/health", (_, res) => res.json({ status: "ok", service: "delivery-service" }));

// Get delivery info for an order
app.get("/api/delivery/:orderId", async (req, res) => {
  try {
    const delivery = await Delivery.findOne({ orderId: req.params.orderId });
    if (!delivery) return res.status(404).json({ error: "Delivery not found" });
    res.json({ delivery });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Driver updates delivery status
app.patch("/api/delivery/:orderId/status", async (req, res) => {
  try {
    const { status } = req.body;
    const delivery = await Delivery.findOneAndUpdate(
      { orderId: req.params.orderId },
      {
        status,
        ...(status === "PICKED_UP"  && { pickedUpAt: new Date() }),
        ...(status === "DELIVERED"  && { deliveredAt: new Date() }),
      },
      { new: true }
    );

    if (!delivery) return res.status(404).json({ error: "Not found" });

    io.to(`order_${req.params.orderId}`).emit("status_update", { status, timestamp: new Date() });

    await publisher.publish("food-orders", JSON.stringify({
      event: "delivery.status_changed",
      data:  { orderId: req.params.orderId, status, userId: req.headers["x-user-id"] },
    }));

    res.json({ delivery });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all active deliveries (admin)
app.get("/api/delivery/active/all", async (req, res) => {
  try {
    const deliveries = await Delivery.find({ status: { $ne: "DELIVERED" } });
    res.json({ deliveries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

server.listen(PORT, () => console.log(`🚴 Delivery Tracking Service running on port ${PORT}`));
