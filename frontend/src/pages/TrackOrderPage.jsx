import { useState, useEffect, useRef } from "react";
import api from "../services/api";

const STEPS = [
  { status: "PENDING",          label: "Order Placed",     icon: "📋", desc: "Your order has been received" },
  { status: "ACCEPTED",         label: "Accepted",         icon: "✅", desc: "Restaurant accepted your order" },
  { status: "PREPARING",        label: "Preparing",        icon: "👨‍🍳", desc: "Chef is cooking your food" },
  { status: "READY",            label: "Ready",            icon: "🎁", desc: "Food is packed and ready" },
  { status: "OUT_FOR_DELIVERY", label: "On the Way",       icon: "🚴", desc: "Delivery partner heading your way" },
  { status: "DELIVERED",        label: "Delivered",        icon: "🎉", desc: "Enjoy your meal!" },
];

// Simulate status progression for demo
const STATUS_SEQUENCE = ["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"];

export default function TrackOrderPage({ navigate, params }) {
  const [order, setOrder] = useState(null);
  const [delivery, setDelivery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentStatusIdx, setCurrentStatusIdx] = useState(0);
  const [eta, setEta] = useState(45);
  const timerRef = useRef(null);

  useEffect(() => {
    fetchData();
    return () => clearInterval(timerRef.current);
  }, []);

  const fetchData = async () => {
    try {
      const [oRes, dRes] = await Promise.allSettled([
        api.get(`/api/orders/${params?.orderId}`),
        api.get(`/api/delivery/${params?.orderId}`),
      ]);

      if (oRes.status === "fulfilled") setOrder(oRes.value.data.order);
      if (dRes.status === "fulfilled") setDelivery(dRes.value.data.delivery);
    } catch {}

    // Simulate status progression for demo
    simulateProgress();
    setLoading(false);
  };

  const simulateProgress = () => {
    let idx = 1;
    timerRef.current = setInterval(() => {
      if (idx < STATUS_SEQUENCE.length) {
        setCurrentStatusIdx(idx);
        setEta(Math.max(0, 45 - idx * 8));
        idx++;
      } else {
        clearInterval(timerRef.current);
      }
    }, 5000);
  };

  const currentStatus = STATUS_SEQUENCE[currentStatusIdx];
  const currentStepIdx = STEPS.findIndex((s) => s.status === currentStatus);
  const isDelivered = currentStatus === "DELIVERED";

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-500">Loading order details...</p>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <button onClick={() => navigate("orders")} className="text-gray-500 hover:text-gray-700 mb-4 flex items-center gap-1">
        ← Back to Orders
      </button>

      <h1 className="text-2xl font-bold text-gray-800 mb-2">Track Order</h1>
      <p className="text-gray-500 text-sm mb-6">#{params?.orderId?.slice(-8).toUpperCase() || "ABC12345"}</p>

      {/* ETA Card */}
      {!isDelivered && (
        <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl p-6 mb-6 text-white text-center">
          <p className="text-orange-100 text-sm mb-1">Estimated Arrival</p>
          <p className="text-5xl font-bold">{eta}</p>
          <p className="text-orange-100">minutes</p>
        </div>
      )}

      {isDelivered && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-6 mb-6 text-center">
          <div className="text-5xl mb-2">🎉</div>
          <h2 className="text-xl font-bold text-green-700">Order Delivered!</h2>
          <p className="text-green-600">Enjoy your meal!</p>
        </div>
      )}

      {/* Progress Steps */}
      <div className="bg-white rounded-2xl shadow-sm p-6 mb-6">
        <h2 className="font-bold text-gray-800 mb-4">Order Status</h2>
        <div className="space-y-4">
          {STEPS.map((step, i) => {
            const isDone    = i <= currentStepIdx;
            const isCurrent = i === currentStepIdx;
            return (
              <div key={step.status} className="flex items-start gap-4">
                <div className="relative">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg transition-all duration-500 ${
                    isDone ? "bg-orange-500 shadow-md shadow-orange-200" : "bg-gray-100"
                  }`}>
                    {isDone ? step.icon : <span className="text-gray-300">{i + 1}</span>}
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={`absolute left-5 top-10 w-0.5 h-4 transition-all duration-500 ${
                      i < currentStepIdx ? "bg-orange-500" : "bg-gray-200"
                    }`} />
                  )}
                </div>
                <div className="flex-1 pb-4">
                  <div className="flex justify-between">
                    <p className={`font-semibold ${isDone ? "text-gray-800" : "text-gray-400"}`}>
                      {step.label}
                    </p>
                    {isCurrent && (
                      <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full animate-pulse">
                        In Progress
                      </span>
                    )}
                  </div>
                  <p className={`text-sm ${isDone ? "text-gray-500" : "text-gray-300"}`}>{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delivery Partner Info */}
      {currentStatusIdx >= 4 && (
        <div className="bg-white rounded-2xl shadow-sm p-4 mb-6">
          <h2 className="font-bold text-gray-800 mb-3">Delivery Partner</h2>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center text-2xl">👨</div>
            <div className="flex-1">
              <p className="font-semibold">{delivery?.driverName || "Ravi Kumar"}</p>
              <div className="flex items-center gap-1">
                <span className="text-yellow-500">⭐</span>
                <span className="text-sm text-gray-600">{delivery?.driverRating || "4.8"}</span>
              </div>
            </div>
            <a
              href={`tel:${delivery?.driverPhone || "9876543210"}`}
              className="bg-green-100 text-green-700 p-3 rounded-xl"
            >
              📞
            </a>
          </div>
        </div>
      )}

      {/* Map Placeholder */}
      {currentStatusIdx >= 4 && !isDelivered && (
        <div className="bg-white rounded-2xl shadow-sm p-4 mb-6">
          <h2 className="font-bold text-gray-800 mb-3">Live Location</h2>
          <div className="bg-gradient-to-br from-green-100 to-blue-100 rounded-xl h-48 flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 opacity-20">
              {/* Mock map grid lines */}
              {[...Array(8)].map((_, i) => (
                <div key={i} className="absolute border-gray-400 border-dashed" style={{
                  left: 0, right: 0, top: `${i * 12.5}%`, borderTopWidth: 1
                }} />
              ))}
              {[...Array(6)].map((_, i) => (
                <div key={i} className="absolute border-gray-400 border-dashed" style={{
                  top: 0, bottom: 0, left: `${i * 16.66}%`, borderLeftWidth: 1
                }} />
              ))}
            </div>
            <div className="text-center z-10">
              <div className="text-5xl animate-bounce">🚴</div>
              <p className="text-sm text-gray-600 mt-2 font-medium">Live tracking active</p>
              <p className="text-xs text-gray-400">Connect to delivery service for real map</p>
            </div>
            {/* Destination marker */}
            <div className="absolute bottom-6 right-8 text-2xl">📍</div>
          </div>
        </div>
      )}

      {/* Order Summary */}
      <div className="bg-white rounded-2xl shadow-sm p-4">
        <h2 className="font-bold text-gray-800 mb-3">Order Summary</h2>
        <div className="space-y-2 text-sm">
          {(order?.items || [
            { name: "Paneer Tikka", quantity: 2, price: 220 },
            { name: "Dal Makhani", quantity: 1, price: 190 },
          ]).map((item, i) => (
            <div key={i} className="flex justify-between">
              <span className="text-gray-700">{item.quantity}× {item.name}</span>
              <span className="text-gray-500">₹{item.price * item.quantity}</span>
            </div>
          ))}
          <div className="border-t pt-2 flex justify-between font-bold text-gray-800">
            <span>Total</span>
            <span>₹{order?.totalAmount || 670}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
