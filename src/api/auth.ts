// Accounts: sign-up, email confirmation, sign-in and password reset. Every function is one request to the
// backend; accounts are saved in its database.

import type { User } from '../types';
import { isValidEmail, normalizeEmail } from '../utils/accounts';
import { ApiError } from './errors';
import { clearFileUrls } from './files';
import { closeLive } from './live';
import { request } from './http';
import { endSession } from './session';
import { refreshSession, serverDeleteAccount, serverSignIn, serverSignOut } from './serverSession';

const WRONG_CREDENTIALS = 'Email or password is wrong.';

/**
 * POST /auth/sign-in   { email, password }
 * Returns the signed-in user. An account that has not confirmed its email is refused with the field
 * `emailNotVerified`, so the page can offer to send the message again.
 */
export async function signIn(email: string, password: string): Promise<User> {
  const key = normalizeEmail(email);
  if (!isValidEmail(key) || password === '') throw new ApiError('VALIDATION', WRONG_CREDENTIALS);
  return serverSignIn(key, password);
}

/**
 * The session the app starts with: the one the refresh cookie of the backend still holds
 * (POST /auth/refresh). `null` when nobody is signed in or the backend cannot be reached.
 */
export async function restoreSession(): Promise<User | null> {
  try {
    return await refreshSession();
  } catch {
    return null;
  }
}

/** POST /auth/sign-out: the backend forgets the refresh token. */
export async function signOut(): Promise<void> {
  await serverSignOut();
  closeLive();
  clearFileUrls();
}

/**
 * DELETE /me: deletes the account for good (see `serverDeleteAccount`). The app then shows the sign-in page, as
 * after signing out.
 */
export async function deleteAccount(password: string): Promise<void> {
  await serverDeleteAccount(password);
  closeLive();
  clearFileUrls();
  endSession();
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
 * whether the address is new or already has an account.
 */
export async function signUp(input: SignUpInput): Promise<void> {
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
