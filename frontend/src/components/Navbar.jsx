import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Navbar({ navigate, currentPage }) {
  const { user, logout } = useAuth();
  const { totalItems } = useCart();

  return (
    <nav className="bg-white border-b sticky top-0 z-50 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <button onClick={() => navigate("home")} className="flex items-center gap-2 font-bold text-orange-500 text-xl">
          🍔 <span>FoodExpress</span>
        </button>

        {/* Nav Links */}
        <div className="hidden sm:flex items-center gap-1">
          {[
            { label: "Restaurants", page: "home",   icon: "🍽️" },
            { label: "My Orders",   page: "orders",  icon: "📦" },
          ].map(({ label, page, icon }) => (
            <button
              key={page}
              onClick={() => navigate(page)}
              className={`flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                currentPage === page
                  ? "bg-orange-50 text-orange-600"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        {/* User Menu */}
        <div className="flex items-center gap-3">
          {totalItems > 0 && (
            <div className="bg-orange-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
              {totalItems}
            </div>
          )}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center text-orange-500 font-bold text-sm">
              {user?.name?.[0]?.toUpperCase() || "?"}
            </div>
            <span className="hidden sm:block text-sm font-medium text-gray-700">{user?.name?.split(" ")[0]}</span>
          </div>
          <button
            onClick={() => { logout(); navigate("login"); }}
            className="text-sm text-gray-500 hover:text-red-500 transition-colors"
          >
            Logout
          </button>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t flex z-50">
        {[
          { label: "Home",    page: "home",   icon: "🏠" },
          { label: "Orders",  page: "orders",  icon: "📦" },
        ].map(({ label, page, icon }) => (
          <button
            key={page}
            onClick={() => navigate(page)}
            className={`flex-1 flex flex-col items-center py-3 text-xs ${
              currentPage === page ? "text-orange-500" : "text-gray-400"
            }`}
          >
            <span className="text-xl">{icon}</span>
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}
