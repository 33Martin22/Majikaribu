// The shop owner's own shop, loaded once for the whole shop dashboard.
// A newly registered owner has no shop yet: `shop` is null and the pages
// send them to "Set up your shop".
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { shopService } from '../services/shopService';

const ShopContext = createContext(null);

export function ShopProvider({ children }) {
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      setShop(await shopService.getMine());
    } catch (err) {
      if (err?.response?.status === 404) setShop(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    reload();
  }, [reload]);

  const value = useMemo(() => ({ shop, setShop, loading, reload, isVerified: shop?.verification_status === 'verified' }), [shop, loading, reload]);
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useMyShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useMyShop must be used inside <ShopProvider>');
  return ctx;
}
