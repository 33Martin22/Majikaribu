// Run an order action (accept, reject, assign rider...) with a busy flag,
// a success toast and readable errors. Returns { run, busy }.
import { useCallback, useState } from 'react';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/apiClient';

export default function useOrderAction(onDone) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(null); // name of the running action

  const run = useCallback(async (name, fn, successMessage) => {
    setBusy(name);
    try {
      const result = await fn();
      if (successMessage) showToast(successMessage);
      onDone?.(result);
      return result;
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
      return null;
    } finally {
      setBusy(null);
    }
  }, [onDone, showToast]);

  return { run, busy };
}
