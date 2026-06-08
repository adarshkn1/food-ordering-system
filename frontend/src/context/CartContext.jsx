import { createContext, useContext, useState } from "react";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cart, setCart] = useState({ restaurantId: null, restaurantName: "", items: [] });
  const [toasts, setToasts] = useState([]);

  const addToast = (message, type = "success") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
  };

  const addItem = (restaurantId, restaurantName, item) => {
    if (cart.restaurantId && cart.restaurantId !== restaurantId) {
      if (!window.confirm("Your cart has items from another restaurant. Clear cart and add new item?")) return;
      setCart({ restaurantId, restaurantName, items: [] });
    }

    setCart((prev) => {
      const existing = prev.items.find((i) => i.menuItemId === item.id);
      if (existing) {
        return {
          ...prev,
          restaurantId,
          restaurantName,
          items: prev.items.map((i) =>
            i.menuItemId === item.id ? { ...i, quantity: i.quantity + 1 } : i
          ),
        };
      }
      return {
        restaurantId,
        restaurantName,
        items: [...prev.items, {
          menuItemId: item.id,
          name:       item.name,
          price:      item.price,
          quantity:   1,
        }],
      };
    });
    addToast(`${item.name} added to cart`);
  };

  const removeItem = (menuItemId) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items
        .map((i) => i.menuItemId === menuItemId ? { ...i, quantity: i.quantity - 1 } : i)
        .filter((i) => i.quantity > 0),
    }));
  };

  const clearCart = () => setCart({ restaurantId: null, restaurantName: "", items: [] });

  const totalItems = cart.items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal   = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <CartContext.Provider value={{ cart, addItem, removeItem, clearCart, totalItems, subtotal, toasts, addToast }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
