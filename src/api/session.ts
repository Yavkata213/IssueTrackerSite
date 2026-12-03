import type { User } from '../types';
import { ApiError } from './errors';

// Who is signed in: a demo account of the mock, or an account of the real backend (see
// serverSession.ts). The mock keeps its session in memory, so reloading the page signs it out. A
// server session is restored from the refresh cookie. Nothing is written to `localStorage` or the URL.

let signedInUserId: string | null = null;
let serverUser: User | null = null;
const endListeners = new Set<() => void>();

/** A session of a demo account, or none. */
export function setSessionUser(userId: string | null): void {
  signedInUserId = userId;
  serverUser = null;
}

/** A session of a backend account, or none. */
export function setServerUser(user: User | null): void {
  signedInUserId = user?.id ?? null;
  serverUser = user;
}

export function hasSession(): boolean {
  return signedInUserId !== null;
}

export function isServerSession(): boolean {
  return serverUser !== null;
}

/** Id of the signed-in user. Throws UNAUTHENTICATED (HTTP 401) when nobody is signed in. */
export function currentUserId(): string {
  if (signedInUserId === null) throw new ApiError('UNAUTHENTICATED', 'Please sign in.');
  return signedInUserId;
}

/** Tells the app when the backend ended the session. Returns how to stop listening. */
export function onSessionEnded(listener: () => void): () => void {
  endListeners.add(listener);
  return () => {
    endListeners.delete(listener);
  };
}

export function endSession(): void {
  setServerUser(null);
  endListeners.forEach((listener) => listener());
}
