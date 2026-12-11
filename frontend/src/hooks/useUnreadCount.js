// Number of unread notifications for the navbar bell. Refreshes every 10 s
// and whenever a page marks notifications as read.
import { useCallback, useEffect, useState } from 'react';
import { notificationService } from '../services/notificationService';
import useInterval from './useInterval';

export default function useUnreadCount() {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => {
    notificationService.list().then((list) => setCount(list.filter((n) => !n.is_read).length)).catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener('mk:notifications', refresh);
    return () => window.removeEventListener('mk:notifications', refresh);
  }, [refresh]);
  useInterval(refresh, 10000);
  return count;
}
