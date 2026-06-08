import { useCart } from "../context/CartContext";

export default function Toast() {
  const { toasts } = useCart();
  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div key={toast.id} className="bg-gray-800 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-medium animate-fade-in">
          {toast.type === "success" ? "✅" : "❌"} {toast.message}
        </div>
      ))}
    </div>
  );
}
