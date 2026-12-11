// Run a callback every `ms` milliseconds while `enabled` is true.
// Used to poll order and payment status (the M-Pesa result arrives later).
import { useEffect, useRef } from 'react';

export default function useInterval(callback, ms, enabled = true) {
  const saved = useRef(callback);
  useEffect(() => { saved.current = callback; }, [callback]);
  useEffect(() => {
    if (!enabled) return undefined;
    const id = setInterval(() => saved.current(), ms);
    return () => clearInterval(id);
  }, [ms, enabled]);
}
