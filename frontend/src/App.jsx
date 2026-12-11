// The full route map of MajiKaribu. Each role has its own layout and is
// wrapped in <ProtectedRoute> so only that role can open it.
//
import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import CustomerLayout from './layouts/CustomerLayout';
import ShopLayout from './layouts/ShopLayout';
import RiderLayout from './layouts/RiderLayout';
import ProtectedRoute from './routes/ProtectedRoute';
import GuestOnlyRoute from './routes/GuestOnlyRoute';
import LandingPage from './pages/public/LandingPage';
import AboutPage from './pages/public/AboutPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import NotFoundPage from './pages/errors/NotFoundPage';
import UnauthorizedPage from './pages/errors/UnauthorizedPage';
import ShopsPage from './pages/public/ShopsPage';
import ShopDetailsPage from './pages/public/ShopDetailsPage';
import ProductDetailsPage from './pages/public/ProductDetailsPage';
import DashboardPage from './pages/customer/DashboardPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import OrdersPage from './pages/customer/OrdersPage';
import OrderTrackingPage from './pages/customer/OrderTrackingPage';
import OrderConfirmationPage from './pages/customer/OrderConfirmationPage';
import SchedulesPage from './pages/customer/SchedulesPage';
import ScheduleFormPage from './pages/customer/ScheduleFormPage';
import AddressesPage from './pages/customer/AddressesPage';
import PaymentsPage from './pages/customer/PaymentsPage';
import NotificationsPage from './pages/shared/NotificationsPage';
import ProfilePage from './pages/shared/ProfilePage';
import ShopDashboardPage from './pages/shop/ShopDashboardPage';
import ShopOrdersPage from './pages/shop/ShopOrdersPage';
import ShopOrderDetailsPage from './pages/shop/ShopOrderDetailsPage';
import ShopDeliveriesPage from './pages/shop/ShopDeliveriesPage';
import ShopProductsPage from './pages/shop/ShopProductsPage';
import ShopRidersPage from './pages/shop/ShopRidersPage';
import ShopSalesPage from './pages/shop/ShopSalesPage';
import ShopProfilePage from './pages/shop/ShopProfilePage';
import RequireShop from './routes/RequireShop';
import RiderTodayPage from './pages/rider/RiderTodayPage';
import RiderDeliveryPage from './pages/rider/RiderDeliveryPage';
import RiderPaymentPage from './pages/rider/RiderPaymentPage';
import RiderHistoryPage from './pages/rider/RiderHistoryPage';
import RiderProfilePage from './pages/rider/RiderProfilePage';
import { ROLES } from './utils/constants';

export default function App() {
  return (
    <Routes>
      {/* ---------- Public ---------- */}
      <Route element={<PublicLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route element={<GuestOnlyRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        <Route path="shops" element={<ShopsPage />} />
        <Route path="shops/:shopId" element={<ShopDetailsPage />} />
        <Route path="shops/:shopId/products/:productId" element={<ProductDetailsPage />} />
        <Route path="unauthorized" element={<UnauthorizedPage />} />
      </Route>

      {/* ---------- Customer ---------- */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.CUSTOMER]} />}>
        <Route path="app" element={<CustomerLayout />}>
          <Route index element={<DashboardPage />} />
          {/* No cart: old links go to the order in progress */}
          <Route path="cart" element={<Navigate to="/app/checkout" replace />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:orderId" element={<OrderTrackingPage />} />
          <Route path="orders/:orderId/confirmation" element={<OrderConfirmationPage />} />
          <Route path="schedules" element={<SchedulesPage />} />
          <Route path="schedules/new" element={<ScheduleFormPage />} />
          <Route path="schedules/:scheduleId/edit" element={<ScheduleFormPage />} />
          <Route path="addresses" element={<AddressesPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* ---------- Shop owner ---------- */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.SHOP_OWNER]} />}>
        <Route path="shop" element={<ShopLayout />}>
          {/* These pages need a shop; new owners are sent to set one up first. */}
          <Route element={<RequireShop />}>
            <Route index element={<ShopDashboardPage />} />
            <Route path="orders" element={<ShopOrdersPage />} />
            <Route path="orders/:orderId" element={<ShopOrderDetailsPage />} />
            <Route path="deliveries" element={<ShopDeliveriesPage />} />
            <Route path="products" element={<ShopProductsPage />} />
            <Route path="riders" element={<ShopRidersPage />} />
            <Route path="sales" element={<ShopSalesPage />} />
          </Route>
          <Route path="profile" element={<ShopProfilePage />} />
          <Route path="account" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage orderPath={(id) => `/shop/orders/${id}`} />} />
        </Route>
      </Route>

      {/* ---------- Rider ---------- */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.RIDER]} />}>
        <Route path="rider" element={<RiderLayout />}>
          <Route index element={<RiderTodayPage />} />
          <Route path="deliveries/:orderId" element={<RiderDeliveryPage />} />
          <Route path="deliveries/:orderId/payment" element={<RiderPaymentPage />} />
          <Route path="history" element={<RiderHistoryPage />} />
          <Route path="notifications" element={<NotificationsPage orderPath={(id) => `/rider/deliveries/${id}`} />} />
          <Route path="profile" element={<RiderProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
