import { useState, useEffect } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import HomePage from "./pages/HomePage";
import RestaurantPage from "./pages/RestaurantPage";
import OrdersPage from "./pages/OrdersPage";
import TrackOrderPage from "./pages/TrackOrderPage";
import Navbar from "./components/Navbar";
import Toast from "./components/Toast";

function AppRoutes() {
  const { user } = useAuth();
  const [page, setPage] = useState("home");
  const [pageParams, setPageParams] = useState({});

  const navigate = (p, params = {}) => {
    setPage(p);
    setPageParams(params);
  };

  if (!user && page !== "register") {
    if (page !== "home" && page !== "restaurant") {
      return <LoginPage navigate={navigate} />;
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {user && <Navbar navigate={navigate} currentPage={page} />}
      {page === "home"      && <HomePage      navigate={navigate} />}
      {page === "login"     && <LoginPage     navigate={navigate} />}
      {page === "register"  && <RegisterPage  navigate={navigate} />}
      {page === "restaurant"&& <RestaurantPage navigate={navigate} params={pageParams} />}
      {page === "orders"    && <OrdersPage    navigate={navigate} />}
      {page === "track"     && <TrackOrderPage navigate={navigate} params={pageParams} />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <AppRoutes />
        <Toast />
      </CartProvider>
    </AuthProvider>
  );
}
