// ============================================================
//  USER SERVICE — Registration, Login, Profile
// ============================================================
const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Joi = require("joi");

const app = express();
app.use(express.json());

const PORT       = process.env.PORT       || 3001;
const MONGO_URI  = process.env.MONGO_URI  || "mongodb://mongo-users:27017/usersdb";
const JWT_SECRET = process.env.JWT_SECRET || "food_order_super_secret_2024";
const JWT_EXPIRY = "7d";

// ── MongoDB Connection ────────────────────────────────────────
mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ User Service connected to MongoDB"))
  .catch((err) => { console.error("MongoDB error:", err); process.exit(1); });

// ── User Schema ───────────────────────────────────────────────
const userSchema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true },
  password:  { type: String, required: true },
  phone:     { type: String },
  role:      { type: String, enum: ["customer", "restaurant_owner", "driver", "admin"], default: "customer" },
  addresses: [{
    label:   String,
    street:  String,
    city:    String,
    pincode: String,
    isDefault: { type: Boolean, default: false },
  }],
  isActive:  { type: Boolean, default: true },
}, { timestamps: true });

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

const User = mongoose.model("User", userSchema);

// ── Validation Schemas ────────────────────────────────────────
const registerSchema = Joi.object({
  name:     Joi.string().min(2).max(50).required(),
  email:    Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  phone:    Joi.string().pattern(/^[0-9]{10}$/),
  role:     Joi.string().valid("customer", "restaurant_owner", "driver"),
});

const loginSchema = Joi.object({
  email:    Joi.string().email().required(),
  password: Joi.string().required(),
});

// ── Helpers ───────────────────────────────────────────────────
function signToken(user) {
  return jwt.sign(
    { userId: user._id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRY }
  );
}

function validate(schema) {
  return (req, res, next) => {
    const { error } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });
    next();
  };
}

// ── Routes ────────────────────────────────────────────────────

// Health
app.get("/health", (_, res) => res.json({ status: "ok", service: "user-service" }));

// Register
app.post("/api/users/register", validate(registerSchema), async (req, res) => {
  try {
    const { name, email, password, phone, role } = req.body;
    const exists = await User.findOne({ email });
    if (exists) return res.status(409).json({ error: "Email already registered" });

    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashed, phone, role });
    const token = signToken(user);

    res.status(201).json({ message: "Registration successful", token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ error: "Registration failed", details: err.message });
  }
});

// Login
app.post("/api/users/login", validate(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: "Invalid credentials" });

    const token = signToken(user);
    res.json({ message: "Login successful", token, user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ error: "Login failed", details: err.message });
  }
});

// Get profile (x-user-id set by Gateway)
app.get("/api/users/profile", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"];
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update profile
app.put("/api/users/profile", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"];
    const { name, phone } = req.body;
    const user = await User.findByIdAndUpdate(userId, { name, phone }, { new: true });
    res.json({ user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add address
app.post("/api/users/addresses", async (req, res) => {
  try {
    const userId = req.headers["x-user-id"];
    const user = await User.findById(userId);
    user.addresses.push(req.body);
    await user.save();
    res.status(201).json({ addresses: user.addresses });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user by ID (internal service-to-service call)
app.get("/api/users/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user: user.toSafeObject() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => console.log(`👤 User Service running on port ${PORT}`));
