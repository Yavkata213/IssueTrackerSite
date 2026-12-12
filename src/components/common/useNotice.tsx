import { useCallback, useMemo, useState } from 'react';
import { ErrorToast } from './ErrorToast';

/**
 * The state and the toast of a short message for a page: call `setNotice(message)` to show it (`null` hides it) and
 * render `toast` once. The message goes away after a few seconds or when it is closed.
 */
export function useNotice(severity: 'error' | 'success' = 'error') {
  const [notice, setNotice] = useState<string | null>(null);
  const clear = useCallback(() => setNotice(null), []);
  const toast = useMemo(() => <ErrorToast message={notice} severity={severity} onClose={clear} />, [notice, severity, clear]);

  return { setNotice, toast };
}
