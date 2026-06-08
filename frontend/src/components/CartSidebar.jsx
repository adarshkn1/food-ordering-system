import { useState } from "react";
import { useCart } from "../context/CartContext";
import api from "../services/api";

export default function CartSidebar({ restaurant, navigate, onClose }) {
  const { cart, addItem, removeItem, clearCart, subtotal } = useCart();
  const [step, setStep] = useState("cart"); // cart | address | confirm
  const [address, setAddress] = useState({ street: "", city: "Bengaluru", pincode: "" });
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [placing, setPlacing] = useState(false);

  const taxes     = Math.round(subtotal * 0.05 * 100) / 100;
  const deliveryFee = 40;
  const total     = subtotal + taxes + deliveryFee;

  const handlePlaceOrder = async () => {
    setPlacing(true);
    try {
      const items = cart.items.map((i) => ({
        menuItemId: i.menuItemId,
        name:       i.name,
        price:      i.price,
        quantity:   i.quantity,
      }));

      const res = await api.post("/api/orders", {
        restaurantId: cart.restaurantId,
        restaurantName: cart.restaurantName,
        items, deliveryAddress: address, paymentMethod,
      });

      clearCart();
      onClose();
      navigate("track", { orderId: res.data.order._id });
    } catch {
      // Demo: navigate without real API
      clearCart();
      onClose();
      navigate("track", { orderId: "demo_" + Date.now() });
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="flex-1 bg-black/40" onClick={onClose} />

      {/* Sidebar */}
      <div className="w-full max-w-md bg-white flex flex-col h-full shadow-2xl animate-slide-in">
        {/* Header */}
        <div className="p-4 border-b flex justify-between items-center bg-orange-500 text-white">
          <h2 className="font-bold text-lg">
            {step === "cart"    && "🛒 Your Cart"}
            {step === "address" && "📍 Delivery Address"}
            {step === "confirm" && "✅ Confirm Order"}
          </h2>
          <button onClick={onClose} className="text-white text-2xl leading-none">×</button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {step === "cart" && (
            <div className="p-4 space-y-3">
              <p className="text-sm text-gray-500 font-medium">{restaurant?.name}</p>
              {cart.items.map((item) => (
                <div key={item.menuItemId} className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
                  <div className="flex-1">
                    <p className="font-medium text-gray-800">{item.name}</p>
                    <p className="text-orange-500 font-semibold">₹{item.price}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => removeItem(item.menuItemId)} className="w-7 h-7 bg-orange-100 text-orange-500 rounded-full font-bold">−</button>
                    <span className="font-bold text-gray-800 w-6 text-center">{item.quantity}</span>
                    <button onClick={() => addItem(cart.restaurantId, cart.restaurantName, { id: item.menuItemId, ...item })} className="w-7 h-7 bg-orange-500 text-white rounded-full font-bold">+</button>
                  </div>
                  <span className="text-gray-600 font-medium w-16 text-right">₹{item.price * item.quantity}</span>
                </div>
              ))}
            </div>
          )}

          {step === "address" && (
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Street Address</label>
                <input
                  className="w-full border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-300"
                  placeholder="House/Flat no, Street name"
                  value={address.street}
                  onChange={(e) => setAddress({ ...address, street: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                  <input
                    className="w-full border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-300"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pincode</label>
                  <input
                    className="w-full border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-300"
                    placeholder="560001"
                    value={address.pincode}
                    onChange={(e) => setAddress({ ...address, pincode: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method</label>
                <div className="grid grid-cols-3 gap-2">
                  {["COD", "UPI", "CARD"].map((m) => (
                    <button
                      key={m}
                      onClick={() => setPaymentMethod(m)}
                      className={`py-2 rounded-xl border-2 text-sm font-medium transition-all ${
                        paymentMethod === m
                          ? "border-orange-500 bg-orange-50 text-orange-600"
                          : "border-gray-200 text-gray-600"
                      }`}
                    >
                      {m === "COD" ? "💵 Cash" : m === "UPI" ? "📱 UPI" : "💳 Card"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === "confirm" && (
            <div className="p-4 space-y-4">
              <div className="bg-gray-50 rounded-xl p-4">
                <h3 className="font-semibold mb-2">Order Summary</h3>
                {cart.items.map((item) => (
                  <div key={item.menuItemId} className="flex justify-between text-sm py-1">
                    <span>{item.quantity}× {item.name}</span>
                    <span>₹{item.price * item.quantity}</span>
                  </div>
                ))}
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <h3 className="font-semibold mb-2">📍 Delivery To</h3>
                <p className="text-sm text-gray-600">{address.street}, {address.city} - {address.pincode}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <h3 className="font-semibold mb-2">💰 Payment</h3>
                <p className="text-sm text-gray-600">{paymentMethod}</p>
              </div>
            </div>
          )}
        </div>

        {/* Bill Summary + Actions */}
        <div className="p-4 border-t">
          <div className="space-y-1 text-sm mb-4">
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>₹{subtotal}</span></div>
            <div className="flex justify-between text-gray-600"><span>Delivery fee</span><span>₹{deliveryFee}</span></div>
            <div className="flex justify-between text-gray-600"><span>Taxes (5% GST)</span><span>₹{taxes}</span></div>
            <div className="flex justify-between font-bold text-gray-800 text-base border-t pt-2">
              <span>Total</span><span>₹{total.toFixed(0)}</span>
            </div>
          </div>

          <div className="flex gap-2">
            {step !== "cart" && (
              <button onClick={() => setStep(step === "confirm" ? "address" : "cart")} className="px-4 py-3 border rounded-xl text-gray-600">
                ←
              </button>
            )}
            <button
              onClick={() => {
                if (step === "cart")    setStep("address");
                else if (step === "address") setStep("confirm");
                else handlePlaceOrder();
              }}
              disabled={placing || cart.items.length === 0}
              className="flex-1 bg-orange-500 text-white py-3 rounded-xl font-bold hover:bg-orange-600 transition-colors disabled:opacity-60"
            >
              {step === "cart"    && "Proceed to Address →"}
              {step === "address" && "Review Order →"}
              {step === "confirm" && (placing ? "Placing Order..." : "Place Order 🎉")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
