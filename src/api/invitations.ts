// Invitations: how people get into a workspace. An admin invites an email address; the person opens
// the emailed link, either signs in (the email already has an account) or chooses a password (a new
// account is created then). Every function is one request to the backend. The link is only ever
// emailed (in development it lands in the backend's `mail-outbox` folder), never returned.

import type { InvitationPreview, InvitationSent, MyInvitation, User } from '../types';
import { ApiError } from './errors';
import { request } from './http';
import { serverAcceptInvitation, serverRequest } from './serverSession';
import { workspaceUrl } from './urls';

// ---- Admin side ---------------------------------------------------------

export interface InvitationInput {
  email: string;
  /** A WORKSPACE-scope role of the workspace; not the Owner role. */
  roleId: string;
}

/**
 * POST /workspaces/{workspaceId}/invitations   { email, roleId }
 * Needs `workspace.members.invite`. The link is emailed; the response never contains it.
 */
export async function createInvitation(workspaceId: string, input: InvitationInput): Promise<InvitationSent> {
  return serverRequest<InvitationSent>({
    method: 'post',
    url: `${workspaceUrl(workspaceId)}/invitations`,
    data: { email: input.email, roleId: input.roleId },
  });
}

/**
 * POST /workspaces/{workspaceId}/invitations/{invitationId}/resend
 * Needs `workspace.members.invite`. A new link replaces the old one, and the week starts again.
 */
export async function resendInvitation(workspaceId: string, invitationId: string): Promise<InvitationSent> {
  return serverRequest<InvitationSent>({ method: 'post', url: `${workspaceUrl(workspaceId)}/invitations/${invitationId}/resend` });
}

/** DELETE /workspaces/{workspaceId}/invitations/{invitationId}. Needs `workspace.members.invite`. */
export async function revokeInvitation(workspaceId: string, invitationId: string): Promise<void> {
  return serverRequest({ method: 'delete', url: `${workspaceUrl(workspaceId)}/invitations/${invitationId}` });
}

// ---- The invited person ------------------------------------------------

/**
 * GET /auth/invitations/{token}   (public)
 * What the invitation page shows. `null` for any link that does not work (wrong, used, revoked or
 * expired), so nothing is revealed about why.
 */
export async function getInvitationPreview(token: string): Promise<InvitationPreview | null> {
  try {
    return await request<InvitationPreview>({ method: 'get', url: `/auth/invitations/${encodeURIComponent(token)}` });
  } catch (failure) {
    if (failure instanceof ApiError && failure.code === 'NOT_FOUND') return null;
    throw failure;
  }
}

export interface AcceptInvitationInput {
  displayName: string;
  password: string;
}

/**
 * POST /auth/invitations/{token}/accept   { displayName, password }   (public)
 * For an email without a confirmed account: creates the account (the link proves the email), joins
 * the workspace and signs the person in. Returns the new user.
 */
export async function acceptInvitation(token: string, input: AcceptInvitationInput): Promise<User> {
  return serverAcceptInvitation(token, input.displayName, input.password);
}

/**
 * POST /me/invitations/accept   { token }   (signed in)
 * For someone who already has an account: it must be the account of the invited email. Returns
 * the id of the workspace they joined.
 */
export async function acceptInvitationAsCurrentUser(token: string): Promise<{ workspaceId: string }> {
  return serverRequest<{ workspaceId: string }>({ method: 'post', url: '/me/invitations/accept', data: { token } });
}

// ---- Invitations of the signed-in person --------------------------------

/**
 * GET /me/invitations
 * Open invitations sent to the email of the signed-in account, so a person can join without the
 * emailed link. Safe because signing in proved the email.
 */
export async function listMyInvitations(): Promise<MyInvitation[]> {
  return serverRequest<MyInvitation[]>({ method: 'get', url: '/me/invitations' });
}

/** POST /me/invitations/{invitationId}/accept. Only an invitation sent to the signed-in account's email. */
export async function acceptMyInvitation(invitationId: string): Promise<{ workspaceId: string }> {
  return serverRequest<{ workspaceId: string }>({ method: 'post', url: `/me/invitations/${invitationId}/accept` });
}
