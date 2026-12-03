import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { onSessionEnded, restoreSession, signIn as apiSignIn, signOut as apiSignOut } from '../api';
import type { User } from '../types';
import { AuthContext } from './authContext';
import type { AuthContextValue } from './authContext';

type AuthState = Pick<AuthContextValue, 'status' | 'user'>;

/**
 * Knows who is signed in. The access token lives only in memory (in `src/api`), never in
 * `localStorage` or `sessionStorage`. After a reload the refresh cookie restores the session of a
 * backend account; a demo account of the mock is signed out.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });

  useEffect(() => {
    if (state.status !== 'loading') return;
    let cancelled = false;
    restoreSession()
      .then((user) => {
        if (!cancelled) setState(user ? { status: 'signedIn', user } : { status: 'signedOut', user: null });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'signedOut', user: null });
      });
    return () => {
      cancelled = true;
    };
  }, [state.status]);

  useEffect(() => onSessionEnded(() => setState({ status: 'signedOut', user: null })), []);

  const signIn = useCallback(async (email: string, password: string) => {
    const user = await apiSignIn(email, password);
    setState({ status: 'signedIn', user });
  }, []);

  const signOut = useCallback(async () => {
    await apiSignOut();
    setState({ status: 'signedOut', user: null });
  }, []);

  const startSession = useCallback((user: User) => setState({ status: 'signedIn', user }), []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, signIn, signOut, startSession }),
    [state, signIn, signOut, startSession],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
