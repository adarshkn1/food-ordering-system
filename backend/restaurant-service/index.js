// ============================================================
//  RESTAURANT SERVICE — Restaurants, Menus, Items
// ============================================================
const express = require("express");
const { Sequelize, DataTypes, Op } = require("sequelize");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3002;

// ── PostgreSQL Connection ─────────────────────────────────────
const sequelize = new Sequelize(
  process.env.DB_NAME     || "restaurantsdb",
  process.env.DB_USER     || "postgres",
  process.env.DB_PASSWORD || "postgres",
  {
    host:    process.env.DB_HOST || "postgres-restaurants",
    dialect: "postgres",
    logging: false,
  }
);

// ── Models ────────────────────────────────────────────────────
const Restaurant = sequelize.define("Restaurant", {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:        { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT },
  cuisine:     { type: DataTypes.STRING },
  ownerId:     { type: DataTypes.STRING, allowNull: false },
  address:     { type: DataTypes.JSONB },
  imageUrl:    { type: DataTypes.STRING },
  rating:      { type: DataTypes.FLOAT, defaultValue: 0 },
  isOpen:      { type: DataTypes.BOOLEAN, defaultValue: true },
  deliveryTime:{ type: DataTypes.INTEGER, defaultValue: 30 }, // minutes
  minOrder:    { type: DataTypes.FLOAT, defaultValue: 0 },
});

const MenuCategory = sequelize.define("MenuCategory", {
  id:           { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:         { type: DataTypes.STRING, allowNull: false },
  restaurantId: { type: DataTypes.UUID, allowNull: false },
  sortOrder:    { type: DataTypes.INTEGER, defaultValue: 0 },
});

const MenuItem = sequelize.define("MenuItem", {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:        { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT },
  price:       { type: DataTypes.FLOAT, allowNull: false },
  imageUrl:    { type: DataTypes.STRING },
  categoryId:  { type: DataTypes.UUID },
  restaurantId:{ type: DataTypes.UUID, allowNull: false },
  isAvailable: { type: DataTypes.BOOLEAN, defaultValue: true },
  isVeg:       { type: DataTypes.BOOLEAN, defaultValue: false },
  tags:        { type: DataTypes.ARRAY(DataTypes.STRING), defaultValue: [] },
  preparationTime: { type: DataTypes.INTEGER, defaultValue: 15 },
});

// ── Associations ──────────────────────────────────────────────
Restaurant.hasMany(MenuCategory, { foreignKey: "restaurantId", as: "categories" });
Restaurant.hasMany(MenuItem,     { foreignKey: "restaurantId", as: "items" });
MenuCategory.hasMany(MenuItem,   { foreignKey: "categoryId",   as: "items" });
MenuItem.belongsTo(MenuCategory, { foreignKey: "categoryId",   as: "category" });

// ── DB Sync & Seed ────────────────────────────────────────────
async function initDB() {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
  console.log("✅ Restaurant Service connected to PostgreSQL");

  const count = await Restaurant.count();
  if (count === 0) await seedData();
}

async function seedData() {
  const r1 = await Restaurant.create({
    name: "Spice Garden", description: "Authentic Indian cuisine",
    cuisine: "Indian", ownerId: "seed-owner-1",
    address: { street: "12 MG Road", city: "Bengaluru", pincode: "560001" },
    rating: 4.5, deliveryTime: 35, minOrder: 150,
  });
  const cat = await MenuCategory.create({ name: "Starters", restaurantId: r1.id, sortOrder: 1 });
  await MenuItem.bulkCreate([
    { name: "Paneer Tikka", description: "Grilled cottage cheese", price: 220, categoryId: cat.id, restaurantId: r1.id, isVeg: true },
    { name: "Chicken 65",   description: "Spicy fried chicken",   price: 280, categoryId: cat.id, restaurantId: r1.id, isVeg: false },
  ]);

  const cat2 = await MenuCategory.create({ name: "Main Course", restaurantId: r1.id, sortOrder: 2 });
  await MenuItem.bulkCreate([
    { name: "Dal Makhani", price: 190, categoryId: cat2.id, restaurantId: r1.id, isVeg: true },
    { name: "Butter Chicken", price: 320, categoryId: cat2.id, restaurantId: r1.id },
  ]);

  console.log("🌱 Database seeded with sample data");
}

initDB().catch(console.error);

// ── Routes ────────────────────────────────────────────────────
app.get("/health", (_, res) => res.json({ status: "ok", service: "restaurant-service" }));

// List restaurants (with search & filter)
app.get("/api/restaurants", async (req, res) => {
  try {
    const { search, cuisine, isOpen } = req.query;
    const where = {};
    if (search)  where.name    = { [Op.iLike]: `%${search}%` };
    if (cuisine) where.cuisine = cuisine;
    if (isOpen !== undefined) where.isOpen = isOpen === "true";

    const restaurants = await Restaurant.findAll({ where, order: [["rating", "DESC"]] });
    res.json({ restaurants });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get restaurant by ID
app.get("/api/restaurants/:id", async (req, res) => {
  try {
    const restaurant = await Restaurant.findByPk(req.params.id);
    if (!restaurant) return res.status(404).json({ error: "Restaurant not found" });
    res.json({ restaurant });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get restaurant menu
app.get("/api/restaurants/:id/menu", async (req, res) => {
  try {
    const categories = await MenuCategory.findAll({
      where: { restaurantId: req.params.id },
      include: [{ model: MenuItem, as: "items", where: { isAvailable: true }, required: false }],
      order: [["sortOrder", "ASC"]],
    });
    res.json({ categories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create restaurant (owners only)
app.post("/api/restaurants", async (req, res) => {
  try {
    const ownerId = req.headers["x-user-id"];
    const restaurant = await Restaurant.create({ ...req.body, ownerId });
    res.status(201).json({ restaurant });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add menu item
app.post("/api/restaurants/:id/menu", async (req, res) => {
  try {
    const item = await MenuItem.create({ ...req.body, restaurantId: req.params.id });
    res.status(201).json({ item });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Toggle restaurant open/close
app.patch("/api/restaurants/:id/toggle", async (req, res) => {
  try {
    const restaurant = await Restaurant.findByPk(req.params.id);
    if (!restaurant) return res.status(404).json({ error: "Not found" });
    restaurant.isOpen = !restaurant.isOpen;
    await restaurant.save();
    res.json({ restaurant });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => console.log(`🍽️  Restaurant Service running on port ${PORT}`));
