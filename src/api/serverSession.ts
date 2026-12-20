// The session of an account. The access token (JWT) is kept in memory only. The refresh token is in an
// httpOnly cookie this code cannot read; every refresh replaces it and the old one stops working, so
// refreshes must never run side by side: the backend would take the second one for a stolen token and
// end the session.

import type { AxiosRequestConfig } from 'axios';
import type { User } from '../types';
import { ApiError } from './errors';
import { request } from './http';
import { endSession, setSessionActive } from './session';

interface SessionResponse {
  accessToken: string;
  expiresInSeconds: number;
  user: User;
}

let accessToken: string | null = null;
let accessTokenExpiresAt = 0;
/** A token with less time left than this is replaced before it is handed to the live connection. */
const RENEW_MARGIN_MS = 120_000;
let refreshing: Promise<User> | null = null;

function keep(session: SessionResponse): User {
  accessToken = session.accessToken;
  accessTokenExpiresAt = Date.now() + session.expiresInSeconds * 1000;
  setSessionActive(true);
  return session.user;
}

/** One at a time across the tabs of this browser, because they share the cookie. */
function oneTabAtATime<T>(task: () => Promise<T>): Promise<T> {
  // Locks are missing on plain http pages other than localhost.
  if (!navigator.locks) return task();
  return navigator.locks.request('issue-tracker-session', task) as Promise<T>;
}

export async function serverSignIn(email: string, password: string): Promise<User> {
  return keep(await request<SessionResponse>({ method: 'post', url: '/auth/sign-in', data: { email, password } }));
}

/**
 * POST /auth/invitations/{token}/accept: for an invited email without an account. The backend creates the account,
 * joins the workspace and starts the session, like a sign-in.
 */
export async function serverAcceptInvitation(token: string, displayName: string, password: string): Promise<User> {
  return keep(
    await request<SessionResponse>({
      method: 'post',
      url: `/auth/invitations/${encodeURIComponent(token)}/accept`,
      data: { displayName, password },
    }),
  );
}

/** A new access token from the cookie. Callers that arrive while one is running share its result. */
export function refreshSession(): Promise<User> {
  refreshing ??= oneTabAtATime(async () => keep(await request<SessionResponse>({ method: 'post', url: '/auth/refresh' }))).finally(
    () => {
      refreshing = null;
    },
  );
  return refreshing;
}

/**
 * The access token for a connection that cannot send headers (the live WebSocket), or null when nobody is signed in.
 * A token that is about to run out is replaced first. `expiresAt` is when the returned token ends (ms since 1970).
 */
export async function freshAccessToken(): Promise<{ token: string; expiresAt: number } | null> {
  if (accessToken === null) return null;
  if (accessTokenExpiresAt - Date.now() < RENEW_MARGIN_MS) await refreshSession();
  // The refresh may have ended the session.
  if (accessToken === null) return null;
  return { token: accessToken, expiresAt: accessTokenExpiresAt };
}

export async function serverSignOut(): Promise<void> {
  try {
    await oneTabAtATime(() => request({ method: 'post', url: '/auth/sign-out' }));
  } catch {
    // The person is signed out here in any case. If the server was not reached, the cookie stays
    // and the next reload restores the session.
  } finally {
    accessToken = null;
    setSessionActive(false);
  }
}

const isUnauthenticated = (failure: unknown) => failure instanceof ApiError && failure.code === 'UNAUTHENTICATED';

/**
 * A request to the backend that needs a signed-in account. It sends the access token; an expired token is
 * replaced once and the request is sent again (a 401 means nothing was done, so that is safe). A session
 * that is over signs the person out.
 */
export async function serverRequest<T = void>(config: AxiosRequestConfig): Promise<T> {
  const send = () =>
    request<T>({ ...config, headers: { ...config.headers, Authorization: `Bearer ${accessToken}` } });

  try {
    return await send();
  } catch (failure) {
    if (!isUnauthenticated(failure)) throw failure;
  }
  try {
    await refreshSession();
    return await send();
  } catch (failure) {
    if (isUnauthenticated(failure)) {
      accessToken = null;
      endSession();
    }
    throw failure;
  }
}

/** GET /me. */
export function fetchServerUser(): Promise<User> {
  return serverRequest<User>({ method: 'get', url: '/me' });
}

/** Like {@link serverRequest}, but a 404 gives `null`: the pages show "not found" for a missing section or issue. */
export async function serverRequestOrNull<T>(config: AxiosRequestConfig): Promise<T | null> {
  try {
    return await serverRequest<T>(config);
  } catch (failure) {
    if (failure instanceof ApiError && failure.code === 'NOT_FOUND') return null;
    throw failure;
  }
}

/**
 * DELETE /me   { password }   (204)
 * Deletes the account for good. A refusal (wrong password, a workspace still owned) arrives as an `ApiError`;
 * on success the access token is dropped, as after signing out.
 */
export async function serverDeleteAccount(password: string): Promise<void> {
  await serverRequest({ method: 'delete', url: '/me', data: { password } });
  accessToken = null;
  setSessionActive(false);
}
