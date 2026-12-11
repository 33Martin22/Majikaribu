// Load data for a page and track loading / error state.
//   const { data, loading, error, reload } = useAsync(() => orderService.get(id), [id]);
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../services/apiClient';

export default function useAsync(asyncFn, deps = [], { initialData = null } = {}) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const fnRef = useRef(asyncFn);
  useLayoutEffect(() => { fnRef.current = asyncFn; });

  // silent = refresh without showing the spinner (used for polling)
  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const result = await fnRef.current();
      setData(result);
      return result;
    } catch (err) {
      setError(getErrorMessage(err));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetching data when the page opens (or its id changes) is a normal use of an effect.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    load();
    // oxlint-disable-next-line react/exhaustive-deps
  }, deps);

  return { data, setData, loading, error, reload: load };
}
