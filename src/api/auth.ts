// Accounts: sign-up, email confirmation, sign-in and password reset. These talk to the real backend
// and are saved in its database. The demo accounts of the mock (the seed people, and people created
// by accepting a mock invitation) stay in memory so the rest of the app can be tried with them: only
// their sign-in and sign-out are handled here.

import type { User } from '../types';
import { isValidEmail, normalizeEmail } from '../utils/accounts';
import { clone } from './internal';
import { ApiError } from './errors';
import { clearFileUrls } from './files';
import { closeLive } from './live';
import { request } from './http';
import { credentials, DEMO_PASSWORD_HASH, DEMO_PASSWORD_SALT, loginAttempts } from './mockAuthData';
import type { CredentialRecord } from './mockAuthData';
import { users } from './mockData';
import { refreshSession, serverSignIn, serverSignOut } from './serverSession';
import { currentUserId, hasSession, isServerSession, setSessionUser } from './session';
import { hashPassword, randomToken } from './tokens';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

const WRONG_CREDENTIALS = 'Email or password is wrong.';

function credentialOf(userId: string): CredentialRecord {
  return credentials.get(userId) ?? { salt: DEMO_PASSWORD_SALT, hash: DEMO_PASSWORD_HASH };
}

/** Stores the password of a demo account. The mock keeps the salt next to the hash. */
export async function storePassword(userId: string, password: string): Promise<void> {
  const salt = randomToken();
  credentials.set(userId, { salt, hash: await hashPassword(salt, password) });
}

function findDemoUser(email: string): User | undefined {
  return users.find((u) => normalizeEmail(u.email) === email);
}

function minutesLeft(until: number): number {
  return Math.max(1, Math.ceil((until - Date.now()) / 60000));
}

/** Mock sign-in of a demo account. After five wrong passwords its email is locked for 15 minutes. */
async function signInDemoUser(user: User, key: string, password: string): Promise<User> {
  const attempts = loginAttempts.get(key) ?? { count: 0, lockedUntil: 0 };
  if (attempts.lockedUntil > Date.now()) {
    throw new ApiError('VALIDATION', `Too many attempts. Try again in ${minutesLeft(attempts.lockedUntil)} minutes.`);
  }

  const credential = credentialOf(user.id);
  if ((await hashPassword(credential.salt, password)) !== credential.hash) {
    const count = attempts.count + 1;
    loginAttempts.set(key, count >= MAX_FAILED_ATTEMPTS ? { count: 0, lockedUntil: Date.now() + LOCK_MS } : { count, lockedUntil: 0 });
    throw new ApiError('VALIDATION', WRONG_CREDENTIALS);
  }

  loginAttempts.delete(key);
  setSessionUser(user.id);
  return clone(user);
}

/**
 * POST /auth/sign-in   { email, password }
 * Returns the signed-in user. A demo account is checked by the mock, every other email by the
 * backend. An account that has not confirmed its email is refused with the field `emailNotVerified`,
 * so the page can offer to send the message again.
 */
export async function signIn(email: string, password: string): Promise<User> {
  const key = normalizeEmail(email);
  if (!isValidEmail(key) || password === '') throw new ApiError('VALIDATION', WRONG_CREDENTIALS);

  const demoUser = findDemoUser(key);
  return demoUser ? signInDemoUser(demoUser, key, password) : serverSignIn(key, password);
}

/**
 * The session the app starts with: the one already open, or the one the refresh cookie of the
 * backend still holds (POST /auth/refresh). `null` when nobody is signed in.
 */
export async function restoreSession(): Promise<User | null> {
  if (hasSession() && !isServerSession()) {
    const demoUser = users.find((u) => u.id === currentUserId());
    return demoUser ? clone(demoUser) : null;
  }
  try {
    return await refreshSession();
  } catch {
    // No cookie, an ended session, or no backend running: the demo accounts still work.
    return null;
  }
}

/** POST /auth/sign-out: the backend forgets the refresh token. */
export async function signOut(): Promise<void> {
  if (isServerSession()) await serverSignOut();
  else setSessionUser(null);
  closeLive();
  clearFileUrls();
}

// ---- Password reset ---------------------------------------------------

/**
 * POST /auth/password-reset   { email }
 * Always answers the same way, so nobody can find out which emails have an account.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await request({ method: 'post', url: '/auth/password-reset', data: { email: normalizeEmail(email) } });
}

/** GET /auth/password-reset/{token}: is the link still usable? */
export async function checkPasswordResetLink(token: string): Promise<boolean> {
  const status = await request<{ valid: boolean }>({ url: `/auth/password-reset/${encodeURIComponent(token)}` });
  return status.valid;
}

/**
 * POST /auth/password-reset/{token}   { password }
 * Sets the new password, uses up the link and signs the account out everywhere.
 */
export async function resetPassword(token: string, password: string): Promise<void> {
  await request({ method: 'post', url: `/auth/password-reset/${encodeURIComponent(token)}`, data: { password } });
}

// ---- Sign-up and email verification -------------------------------------

export interface SignUpInput {
  displayName: string;
  email: string;
  password: string;
}

/**
 * POST /auth/sign-up   { displayName, email, password }
 * Creates an account that cannot sign in until its email is confirmed. The answer is the same
 * whether the address is new or already has an account. A demo address counts as taken: nothing is
 * created, because its sign-in is handled by the mock.
 */
export async function signUp(input: SignUpInput): Promise<void> {
  if (findDemoUser(normalizeEmail(input.email))) return;
  await request({ method: 'post', url: '/auth/sign-up', data: input });
}

/** GET /auth/verify-email/{token}: is the link still usable? Does not use it up (mail scanners open links). */
export async function checkEmailVerificationLink(token: string): Promise<boolean> {
  const status = await request<{ valid: boolean }>({ url: `/auth/verify-email/${encodeURIComponent(token)}` });
  return status.valid;
}

/**
 * POST /auth/verify-email/{token}   { password }
 * Confirms the address; the person then signs in as usual. The password chosen at sign-up is needed
 * as well as the link.
 */
export async function verifyEmail(token: string, password: string): Promise<void> {
  await request({ method: 'post', url: `/auth/verify-email/${encodeURIComponent(token)}`, data: { password } });
}

/**
 * POST /auth/verify-email/resend   { email }
 * Always answers the same way. Only an account that is not confirmed yet gets a new link.
 */
export async function resendVerificationEmail(email: string): Promise<void> {
  await request({ method: 'post', url: '/auth/verify-email/resend', data: { email: normalizeEmail(email) } });
}
