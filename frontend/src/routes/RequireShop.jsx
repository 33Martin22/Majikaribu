// Shop pages that need a shop (orders, products...) send an owner without
// one to the setup form first.
import { Navigate, Outlet } from 'react-router-dom';
import FullPageLoader from '../components/common/FullPageLoader';
import { useMyShop } from '../context/ShopContext';

export default function RequireShop() {
  const { shop, loading } = useMyShop();
  if (loading) return <FullPageLoader />;
  if (!shop) return <Navigate to="/shop/profile" replace />;
  return <Outlet />;
}
