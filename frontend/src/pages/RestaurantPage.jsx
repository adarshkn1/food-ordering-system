import { useState, useEffect } from "react";
import api from "../services/api";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import CartSidebar from "../components/CartSidebar";

const MOCK_MENU = {
  categories: [
    {
      id: "c1", name: "Starters",
      items: [
        { id: "i1", name: "Paneer Tikka",    price: 220, description: "Grilled cottage cheese in spicy marinade", isVeg: true,  preparationTime: 15 },
        { id: "i2", name: "Chicken 65",      price: 280, description: "Crispy fried chicken, Hyderabadi style",  isVeg: false, preparationTime: 20 },
        { id: "i3", name: "Veg Spring Rolls",price: 160, description: "Crispy rolls with mixed vegetables",      isVeg: true,  preparationTime: 12 },
      ],
    },
    {
      id: "c2", name: "Main Course",
      items: [
        { id: "i4", name: "Dal Makhani",    price: 190, description: "Slow-cooked black lentils",       isVeg: true,  preparationTime: 25 },
        { id: "i5", name: "Butter Chicken", price: 320, description: "Creamy tomato-based chicken",    isVeg: false, preparationTime: 25 },
        { id: "i6", name: "Palak Paneer",   price: 210, description: "Cottage cheese in spinach gravy",isVeg: true,  preparationTime: 20 },
      ],
    },
    {
      id: "c3", name: "Breads",
      items: [
        { id: "i7", name: "Butter Naan",   price: 40, description: "Soft leavened bread",       isVeg: true, preparationTime: 8 },
        { id: "i8", name: "Garlic Roti",   price: 35, description: "Whole wheat garlic bread",  isVeg: true, preparationTime: 8 },
      ],
    },
  ],
};

export default function RestaurantPage({ navigate, params }) {
  const { user } = useAuth();
  const { cart, addItem, removeItem } = useCart();
  const [restaurant, setRestaurant] = useState(params?.restaurant || null);
  const [menu, setMenu] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState(null);
  const [showCart, setShowCart] = useState(false);
  const [vegOnly, setVegOnly] = useState(false);

  useEffect(() => {
    fetchData();
  }, [params?.id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [rRes, mRes] = await Promise.all([
        api.get(`/api/restaurants/${params.id}`),
        api.get(`/api/restaurants/${params.id}/menu`),
      ]);
      setRestaurant(rRes.data.restaurant);
      setMenu(mRes.data);
    } catch {
      setMenu(MOCK_MENU);
    } finally {
      setLoading(false);
      setActiveCategory(menu?.categories?.[0]?.id || MOCK_MENU.categories[0].id);
    }
  };

  const getItemQuantity = (itemId) =>
    cart.items.find((i) => i.menuItemId === itemId)?.quantity || 0;

  const categories = menu?.categories || MOCK_MENU.categories;
  const r = restaurant || params?.restaurant || { name: "Restaurant", rating: 4.5, deliveryTime: 35, minOrder: 150 };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      {/* Restaurant Header */}
      <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl p-6 mb-6 text-white">
        <button onClick={() => navigate("home")} className="text-white/80 hover:text-white mb-3 flex items-center gap-1">
          ← Back
        </button>
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold">{r.name}</h1>
            <p className="text-orange-100">{r.cuisine} • {r.description}</p>
            <div className="flex gap-4 mt-3 text-sm">
              <span>⭐ {r.rating?.toFixed?.(1) || "4.5"}</span>
              <span>🕐 {r.deliveryTime || 35} min</span>
              <span>Min ₹{r.minOrder || 150}</span>
            </div>
          </div>
          {cart.items.length > 0 && (
            <button
              onClick={() => setShowCart(true)}
              className="bg-white text-orange-500 font-bold px-4 py-2 rounded-xl"
            >
              🛒 {cart.items.reduce((s, i) => s + i.quantity, 0)} items
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-6">
        {/* Category Sidebar */}
        <div className="hidden md:block w-48 shrink-0">
          <div className="bg-white rounded-xl p-3 shadow-sm sticky top-4">
            <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wide mb-3 px-2">Menu</h3>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium mb-1 transition-all ${
                  activeCategory === cat.id
                    ? "bg-orange-50 text-orange-500"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {cat.name}
                <span className="float-right text-gray-400">{cat.items?.length}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Menu Items */}
        <div className="flex-1">
          {/* Veg Filter */}
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-gray-800">Menu</h2>
            <label className="flex items-center gap-2 cursor-pointer">
              <div className={`w-10 h-5 rounded-full transition-colors ${vegOnly ? "bg-green-500" : "bg-gray-300"}`}>
                <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${vegOnly ? "translate-x-5" : ""}`} />
              </div>
              <input type="checkbox" className="sr-only" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} />
              <span className="text-sm font-medium text-green-700">🥗 Veg only</span>
            </label>
          </div>

          {categories.map((cat) => {
            const filtered = cat.items?.filter((i) => !vegOnly || i.isVeg) || [];
            if (filtered.length === 0) return null;
            return (
              <div key={cat.id} className="mb-8" id={cat.id}>
                <h3 className="font-bold text-gray-800 text-lg mb-3 pb-2 border-b">{cat.name}</h3>
                <div className="space-y-3">
                  {filtered.map((item) => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      quantity={getItemQuantity(item.id)}
                      onAdd={() => {
                        if (!user) return navigate("login");
                        addItem(r.id || params?.id, r.name, item);
                      }}
                      onRemove={() => removeItem(item.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cart Sidebar */}
      {showCart && (
        <CartSidebar
          restaurant={r}
          navigate={navigate}
          onClose={() => setShowCart(false)}
        />
      )}

      {/* Floating Cart Button */}
      {cart.items.length > 0 && !showCart && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2">
          <button
            onClick={() => setShowCart(true)}
            className="bg-orange-500 text-white px-8 py-3 rounded-full shadow-xl font-bold flex items-center gap-3 hover:bg-orange-600 transition-all"
          >
            🛒 {cart.items.reduce((s, i) => s + i.quantity, 0)} items
            <span className="bg-white text-orange-500 px-2 py-0.5 rounded-full text-sm">
              ₹{cart.items.reduce((s, i) => s + i.price * i.quantity, 0)}
            </span>
            View Cart →
          </button>
        </div>
      )}
    </div>
  );
}

function MenuItemCard({ item, quantity, onAdd, onRemove }) {
  return (
    <div className="bg-white rounded-xl p-4 shadow-sm flex gap-4">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <span className={`w-4 h-4 border-2 rounded-sm flex items-center justify-center ${item.isVeg ? "border-green-500" : "border-red-500"}`}>
            <span className={`w-2 h-2 rounded-full ${item.isVeg ? "bg-green-500" : "bg-red-500"}`} />
          </span>
          <h4 className="font-semibold text-gray-800">{item.name}</h4>
        </div>
        <p className="text-gray-500 text-sm mb-2">{item.description}</p>
        <div className="flex items-center gap-3">
          <span className="font-bold text-gray-800">₹{item.price}</span>
          <span className="text-xs text-gray-400">⏱ {item.preparationTime} min</span>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center">
        {quantity === 0 ? (
          <button
            onClick={onAdd}
            className="bg-orange-500 text-white px-5 py-2 rounded-lg font-semibold hover:bg-orange-600 transition-colors"
          >
            ADD
          </button>
        ) : (
          <div className="flex items-center gap-2 bg-orange-50 rounded-lg">
            <button onClick={onRemove} className="w-8 h-8 text-orange-500 font-bold text-lg hover:bg-orange-100 rounded-l-lg">−</button>
            <span className="w-6 text-center font-bold text-orange-500">{quantity}</span>
            <button onClick={onAdd} className="w-8 h-8 text-orange-500 font-bold text-lg hover:bg-orange-100 rounded-r-lg">+</button>
          </div>
        )}
      </div>
    </div>
  );
}
