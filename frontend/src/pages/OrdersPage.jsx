import { useState, useEffect } from "react";
import api from "../services/api";

const STATUS_CONFIG = {
  PENDING:          { label: "Order Placed",      color: "bg-yellow-100 text-yellow-700", icon: "📋", step: 1 },
  ACCEPTED:         { label: "Accepted",          color: "bg-blue-100 text-blue-700",    icon: "✅", step: 2 },
  PREPARING:        { label: "Preparing",         color: "bg-purple-100 text-purple-700",icon: "👨‍🍳", step: 3 },
  READY:            { label: "Ready for Pickup",  color: "bg-indigo-100 text-indigo-700",icon: "🎁", step: 4 },
  OUT_FOR_DELIVERY: { label: "On the Way",        color: "bg-orange-100 text-orange-700",icon: "🚴", step: 5 },
  DELIVERED:        { label: "Delivered",         color: "bg-green-100 text-green-700",  icon: "🎉", step: 6 },
  CANCELLED:        { label: "Cancelled",         color: "bg-red-100 text-red-700",      icon: "❌", step: 0 },
};

const MOCK_ORDERS = [
  {
    _id: "ord_abc123", restaurantName: "Spice Garden",
    status: "OUT_FOR_DELIVERY", totalAmount: 630,
    items: [{ name: "Paneer Tikka", quantity: 2, price: 220 }, { name: "Dal Makhani", quantity: 1, price: 190 }],
    createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    estimatedDelivery: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  },
  {
    _id: "ord_def456", restaurantName: "Pizza Roma",
    status: "DELIVERED", totalAmount: 799,
    items: [{ name: "Margherita Pizza", quantity: 1, price: 399 }, { name: "Garlic Bread", quantity: 2, price: 200 }],
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

export default function OrdersPage({ navigate }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const res = await api.get("/api/orders");
      setOrders(res.data.orders || []);
    } catch {
      setOrders(MOCK_ORDERS);
    } finally {
      setLoading(false);
    }
  };

  const filtered = filter === "all"
    ? orders
    : orders.filter((o) => o.status === filter.toUpperCase());

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">My Orders</h1>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {["all", "active", "DELIVERED", "CANCELLED"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
              filter === f ? "bg-orange-500 text-white" : "bg-white border text-gray-600 hover:border-orange-300"
            }`}
          >
            {f === "all" ? "All Orders" : f === "active" ? "Active" : f === "DELIVERED" ? "Delivered" : "Cancelled"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => <div key={i} className="bg-white rounded-2xl h-40 animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-6xl mb-4">📦</div>
          <p className="text-xl font-semibold text-gray-700">No orders yet</p>
          <p className="text-gray-500 mb-6">Your order history will appear here</p>
          <button onClick={() => navigate("home")} className="bg-orange-500 text-white px-6 py-2 rounded-xl font-semibold">
            Order Now
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => (
            <OrderCard key={order._id} order={order} navigate={navigate} onRefresh={fetchOrders} />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, navigate, onRefresh }) {
  const config = STATUS_CONFIG[order.status] || STATUS_CONFIG.PENDING;
  const isActive = !["DELIVERED", "CANCELLED"].includes(order.status);
  const [cancelling, setCancelling] = useState(false);

  const cancelOrder = async () => {
    if (!window.confirm("Cancel this order?")) return;
    setCancelling(true);
    try {
      await api.patch(`/api/orders/${order._id}/cancel`, { reason: "User requested cancellation" });
      onRefresh();
    } catch {
      alert("Could not cancel order");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b flex justify-between items-start">
        <div>
          <h3 className="font-bold text-gray-800">{order.restaurantName}</h3>
          <p className="text-gray-500 text-sm">
            #{order._id.slice(-8).toUpperCase()} • {new Date(order.createdAt).toLocaleDateString("en-IN", {
              day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
            })}
          </p>
        </div>
        <span className={`text-xs px-3 py-1 rounded-full font-medium ${config.color}`}>
          {config.icon} {config.label}
        </span>
      </div>

      {/* Progress Bar (active orders) */}
      {isActive && order.status !== "CANCELLED" && (
        <div className="px-4 py-3 bg-orange-50">
          <div className="flex justify-between mb-1">
            {Object.entries(STATUS_CONFIG)
              .filter(([k]) => k !== "CANCELLED")
              .slice(0, 5)
              .map(([key, val]) => (
                <div key={key} className="flex flex-col items-center flex-1">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs mb-1 ${
                    val.step <= config.step ? "bg-orange-500 text-white" : "bg-gray-200"
                  }`}>
                    {val.step <= config.step ? "✓" : val.step}
                  </div>
                  <span className="text-xs text-gray-500 hidden sm:block text-center">{val.label}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Items */}
      <div className="p-4">
        <div className="space-y-1 mb-3">
          {order.items.map((item, i) => (
            <div key={i} className="flex justify-between text-sm">
              <span className="text-gray-700">{item.quantity}× {item.name}</span>
              <span className="text-gray-500">₹{item.price * item.quantity}</span>
            </div>
          ))}
        </div>
        <div className="border-t pt-3 flex justify-between items-center">
          <span className="font-bold text-gray-800">Total: ₹{order.totalAmount}</span>
          <div className="flex gap-2">
            {isActive && (
              <button
                onClick={() => navigate("track", { orderId: order._id })}
                className="bg-orange-500 text-white px-4 py-1.5 rounded-lg text-sm font-medium"
              >
                Track Order
              </button>
            )}
            {["PENDING", "ACCEPTED"].includes(order.status) && (
              <button
                onClick={cancelOrder}
                disabled={cancelling}
                className="border border-red-300 text-red-500 px-4 py-1.5 rounded-lg text-sm"
              >
                {cancelling ? "..." : "Cancel"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
