import { useState, useEffect } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const CUISINE_TYPES = [
  { name: "All", icon: "🍽️" },
  { name: "Indian", icon: "🍛" },
  { name: "Chinese", icon: "🍜" },
  { name: "Italian", icon: "🍕" },
  { name: "Mexican", icon: "🌮" },
  { name: "Thai", icon: "🍲" },
  { name: "Fast Food", icon: "🍔" }
];

export default function HomePage({ navigate }) {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [cuisine, setCuisine] = useState("All");

  useEffect(() => {
    fetchRestaurants();
  }, [search, cuisine]);

  const fetchRestaurants = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search)             params.search  = search;
      if (cuisine !== "All")  params.cuisine = cuisine;
      const res = await api.get("/api/restaurants", { params });
      setRestaurants(res.data.restaurants || []);
    } catch {
      // Show mock data for demo
      setRestaurants(MOCK_RESTAURANTS);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen pb-12">
      {/* Hero Section */}
      <div className="bg-gradient-to-br from-gray-900 to-gray-800 text-white w-full py-16 px-4">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-10">
          <div className="md:w-1/2">
            <h1 className="text-4xl md:text-6xl font-extrabold mb-4 leading-tight">
              {user ? `Hello ${user.name.split(" ")[0]},` : "Hungry?"} <br/>
              <span className="text-orange-500">Order food</span> instantly.
            </h1>
            <p className="text-gray-300 text-lg mb-8 max-w-md">
              Discover top restaurants, incredible dishes, and exact delivery tracking directly to your door.
            </p>
            
            <div className="relative group">
              <input
                type="text"
                placeholder="Search for restaurants, cuisines, or dishes..."
                className="w-full pl-5 pr-14 py-4 rounded-full text-gray-800 text-lg shadow-xl focus:outline-none focus:ring-4 focus:ring-orange-500/50 transition-all duration-300"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <span className="absolute right-2 top-2 h-10 w-10 bg-orange-500 rounded-full flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300 cursor-pointer">
                <span className="text-white text-xl">🔍</span>
              </span>
            </div>
          </div>
          <div className="md:w-1/2 flex justify-center">
            {/* Decorative element replacing an image */}
            <div className="relative w-72 h-72 rounded-full bg-gradient-to-tr from-orange-400 to-red-500 flex items-center justify-center shadow-2xl animate-[spin_30s_linear_infinite]">
              <div className="absolute inset-2 bg-gray-900 rounded-full flex items-center justify-center flex-wrap gap-4 p-8 animate-[spin_30s_reverse_linear_infinite]">
                 <span className="text-4xl hover:scale-110 transition-transform">🍕</span>
                 <span className="text-4xl hover:scale-110 transition-transform">🍔</span>
                 <span className="text-4xl hover:scale-110 transition-transform">🌮</span>
                 <span className="text-4xl hover:scale-110 transition-transform">🍲</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 mt-10">
        
        {/* Categories / Cuisine Filter */}
        <div className="mb-10">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 tracking-tight">What's on your mind?</h2>
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide py-2">
            {CUISINE_TYPES.map((c) => (
              <button
                key={c.name}
                onClick={() => setCuisine(c.name)}
                className={`flex flex-col items-center min-w-[100px] p-4 rounded-2xl transition-all duration-300 ${
                  cuisine === c.name
                    ? "bg-orange-500 text-white shadow-lg shadow-orange-500/40 -translate-y-2"
                    : "bg-white text-gray-600 shadow-sm hover:shadow-md hover:-translate-y-1"
                }`}
              >
                <div className="text-3xl mb-2 bg-gray-50 h-16 w-16 rounded-full flex items-center justify-center shadow-inner">
                  {c.icon}
                </div>
                <span className="font-semibold text-sm">{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Restaurant Grid Section */}
        <div className="mb-6 flex justify-between items-end border-b pb-4">
          <h2 className="text-3xl font-bold text-gray-800 tracking-tight">
            {cuisine !== "All" ? `${cuisine} Delivery` : "Top Restaurants Near You"}
          </h2>
          <span className="text-gray-500 text-sm hidden sm:block">
            {restaurants.length} {restaurants.length === 1 ? 'place' : 'places'} found
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-sm animate-pulse border border-gray-100">
                <div className="h-48 bg-gray-200"></div>
                <div className="p-4">
                  <div className="h-5 bg-gray-200 rounded w-3/4 mb-3"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
                  <div className="flex justify-between">
                    <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8">
            {restaurants.map((r) => (
              <RestaurantCard key={r.id || r._id} restaurant={r} navigate={navigate} />
            ))}
          </div>
        )}

        {!loading && restaurants.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 bg-white rounded-3xl shadow-sm border border-gray-100 mt-6">
            <div className="text-8xl mb-6">🔍</div>
            <h3 className="text-2xl font-bold text-gray-800 mb-2">No restaurants found</h3>
            <p className="text-gray-500 max-w-md text-center mb-6">
              We couldn't find any spots matching your current filters. Try searching for something else or tweaking your cuisine choice.
            </p>
            <button 
              onClick={() => { setSearch(""); setCuisine("All"); }} 
              className="bg-orange-500 text-white px-8 py-3 rounded-full font-bold hover:bg-orange-600 transition-colors shadow-lg hover:shadow-orange-500/30"
            >
              Clear All Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RestaurantCard({ restaurant, navigate }) {
  const COLORS = ["from-orange-400 to-red-500", "from-teal-400 to-emerald-500", "from-purple-500 to-indigo-500", "from-blue-400 to-cyan-500", "from-pink-400 to-rose-500"];
  const colorIndex = Math.abs((restaurant.name || "").charCodeAt(0)) % COLORS.length;
  const gradient = COLORS[colorIndex];
  const cuisineIcon = CUISINE_TYPES.find(c => c.name === restaurant.cuisine)?.icon || "🍽️";

  return (
    <div
      className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 cursor-pointer group border border-gray-100 flex flex-col h-full"
      onClick={() => navigate("restaurant", { id: restaurant.id || restaurant._id, restaurant })}
    >
      <div className={`relative bg-gradient-to-br ${gradient} h-48 flex items-center justify-center overflow-hidden`}>
        {/* Abstract pattern inside the card image area */}
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_white_10%,_transparent_10%)] bg-[length:10px_10px]"></div>
        
        <span className="text-7xl group-hover:scale-110 transition-transform duration-500 drop-shadow-xl relative z-10">
          {cuisineIcon}
        </span>
        
        {/* Promoted / Offer badge */}
        {(restaurant.rating > 4.5) && (
          <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-md text-xs font-bold text-orange-600 shadow-sm z-20">
            Top Rated
          </div>
        )}
      </div>
      
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex justify-between items-start mb-1">
          <h3 className="font-bold text-lg text-gray-900 group-hover:text-orange-500 transition-colors line-clamp-1">
            {restaurant.name}
          </h3>
          <div className="flex items-center gap-1 bg-green-600 text-white px-1.5 py-0.5 rounded text-xs font-bold">
            <span>{restaurant.rating?.toFixed(1) || "4.5"}</span>
            <span className="text-[10px]">★</span>
          </div>
        </div>
        
        <p className="text-gray-500 text-sm mb-3 line-clamp-1">{restaurant.cuisine} • {restaurant.description}</p>
        
        <div className="mt-auto border-t border-gray-100 pt-3 flex items-center gap-4 text-xs text-gray-600 font-medium">
          <div className="flex items-center gap-1 bg-gray-50 px-2 py-1 rounded-md">
            <span>🕐</span>
            <span>{restaurant.deliveryTime || 35} mins</span>
          </div>
          <div className="flex items-center gap-1 bg-gray-50 px-2 py-1 rounded-md">
            <span>🏷️</span>
            <span>₹{restaurant.minOrder || 150} for two</span>
          </div>
        </div>
        
        {restaurant.isOpen === false && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex items-center justify-center z-30">
            <span className="bg-red-500 text-white px-6 py-2 rounded-full font-bold shadow-lg transform -rotate-12 text-lg border-2 border-white">
              Currently Closed
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

const MOCK_RESTAURANTS = [
  { id: "r1", name: "Spice Garden",   cuisine: "Indian",    rating: 4.8, deliveryTime: 35, minOrder: 400, isOpen: true,  description: "Authentic North Indian Curries built with love" },
  { id: "r2", name: "Dragon Palace",  cuisine: "Chinese",   rating: 4.2, deliveryTime: 25, minOrder: 300, isOpen: true,  description: "Best Noodles & Dimsums" },
  { id: "r3", name: "Pizza Roma",     cuisine: "Italian",   rating: 4.7, deliveryTime: 40, minOrder: 600, isOpen: true,  description: "Wood-fired artisanal pizzas" },
  { id: "r4", name: "Burger Junction",cuisine: "Fast Food", rating: 4.1, deliveryTime: 20, minOrder: 250, isOpen: true,  description: "Gourmet juicy American burgers" },
  { id: "r5", name: "Taco Fiesta",    cuisine: "Mexican",   rating: 4.4, deliveryTime: 30, minOrder: 350, isOpen: false, description: "Spicy Mexican wraps & bowls" },
  { id: "r6", name: "Thai Orchid",    cuisine: "Thai",      rating: 4.6, deliveryTime: 45, minOrder: 500, isOpen: true,  description: "Traditional Thai curries & specials" },
  { id: "r7", name: "Bakehouse",      cuisine: "Fast Food", rating: 4.3, deliveryTime: 15, minOrder: 200, isOpen: true,  description: "Freshly baked cookies & shakes" },
  { id: "r8", name: "Dosas & More",   cuisine: "Indian",    rating: 4.5, deliveryTime: 25, minOrder: 150, isOpen: true,  description: "Crispy delicious South Indian" },
];
