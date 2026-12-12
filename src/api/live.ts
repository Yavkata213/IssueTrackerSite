// The live connection to the backend (WebSocket /api/live): the board and the issue page hear about changes of
// other people without reloading.
//
// A browser cannot send an Authorization header with a WebSocket, so the connection signs in with its first
// message (the access token). The server closes a connection whose token ran out, so a new token is sent
// before that. Messages carry ids only: a page asks the API for what it shows.

import { freshAccessToken } from './serverSession';
import { hasSession, onSessionEnded } from './session';

const PATH = '/api/live';
/** The server's close code for "sign in again" and for "too many connections or messages". */
const CLOSE_NOT_SIGNED_IN = 4401;
const CLOSE_LIMIT_REACHED = 4429;
/** The new token is sent this long before the old one ends. */
const RENEW_BEFORE_MS = 90_000;
const RETRY_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000];
const LIMIT_RETRY_MS = 60_000;

export interface LiveViewer {
  userId: string;
  displayName: string;
}

interface LiveChange {
  type: 'change';
  sectionId: string;
  /** What happened, such as `issue.moved` or `status.created`. */
  action: string;
  entityType: string;
  entityId: string;
  /** Who did it. */
  actorId: string;
}

/** Something changed at workspace level (sections, roles, members, invitations, settings). No ids of sections or people. */
interface LiveWorkspaceChange {
  type: 'workspace';
  workspaceId: string;
  /** What happened, such as `role.updated`, `section.created` or `section.member.added`; `access.revoked` when this connection lost the workspace. */
  action: string;
  actorId: string | null;
}

/** What a follower of the workspace hears: a change, or `reconnected` after the connection was lost and is back. */
export type WorkspaceEvent = LiveWorkspaceChange | { type: 'reconnected' };

export type LiveEvent =
  | LiveChange
  | LiveWorkspaceChange
  | { type: 'viewers'; viewers: LiveViewer[] }
  /** The connection was lost and is back: changes may have been missed, so reload what is shown. */
  | { type: 'reconnected' };

type Listener = (event: LiveEvent) => void;

/** A message of the live text of an issue (`doc.*`, or an `error`/`revoked` about it), or the loss of the connection. */
export interface DocMessage {
  type: string;
  [field: string]: unknown;
}

type DocListener = (message: DocMessage) => void;

interface DocEntry {
  workspaceId: string;
  sectionId: string;
  clientId: number;
  listener: DocListener;
}

interface Subscription {
  topic: 'WORKSPACE' | 'SECTION' | 'ISSUE';
  workspaceId: string;
  sectionId?: string;
  issueId?: string;
  listeners: Set<Listener>;
}

const subscriptions = new Map<string, Subscription>();
const docs = new Map<string, DocEntry>();
let socket: WebSocket | null = null;
let isReady = false;
let hasBeenReady = false;
let retries = 0;
let retryTimer: number | undefined;
let renewTimer: number | undefined;
let nextRetryMs: number | null = null;

function keyOf(subscription: Pick<Subscription, 'topic' | 'workspaceId' | 'sectionId' | 'issueId'>): string {
  if (subscription.topic === 'WORKSPACE') return `W:${subscription.workspaceId}`;
  return subscription.topic === 'SECTION' ? `S:${subscription.sectionId}` : `I:${subscription.issueId}`;
}

function address(): string {
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}${PATH}`;
}

function sendJson(message: object): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function sendSubscribe(subscription: Subscription, type: 'subscribe' | 'unsubscribe'): void {
  const { topic, workspaceId, sectionId, issueId } = subscription;
  sendJson({ type, topic, workspaceId, sectionId, issueId });
}

function notify(key: string, event: LiveEvent): void {
  subscriptions.get(key)?.listeners.forEach((listener) => listener(event));
}

function sendJoin(issueId: string, entry: DocEntry): void {
  sendJson({ type: 'doc.join', workspaceId: entry.workspaceId, sectionId: entry.sectionId, issueId, clientId: entry.clientId });
}

/** True when nobody follows or edits anything: the connection is not needed. */
function isIdle(): boolean {
  return subscriptions.size === 0 && docs.size === 0;
}

function notifyAll(event: LiveEvent): void {
  subscriptions.forEach((subscription) => subscription.listeners.forEach((listener) => listener(event)));
}

/** Signs the open connection in with the current token (or a new one) and plans the next renewal. */
async function signIn(openSocket: WebSocket): Promise<void> {
  const session = await freshAccessToken().catch(() => null);
  if (openSocket !== socket || openSocket.readyState !== WebSocket.OPEN) return;
  if (!session) {
    openSocket.close();
    return;
  }
  openSocket.send(JSON.stringify({ type: 'auth', token: session.token }));
  window.clearTimeout(renewTimer);
  renewTimer = window.setTimeout(() => void signIn(openSocket), Math.max(session.expiresAt - Date.now() - RENEW_BEFORE_MS, 5_000));
}

function handleMessage(data: unknown): void {
  if (typeof data !== 'string') return;
  let message: Record<string, unknown>;
  try {
    message = JSON.parse(data) as Record<string, unknown>;
  } catch {
    return;
  }
  switch (message.type) {
    case 'ready':
      if (!isReady) {
        isReady = true;
        retries = 0;
        subscriptions.forEach((subscription) => sendSubscribe(subscription, 'subscribe'));
        docs.forEach((entry, issueId) => sendJoin(issueId, entry));
        if (hasBeenReady) notifyAll({ type: 'reconnected' });
        hasBeenReady = true;
      }
      break;
    case 'change':
      notify(`S:${String(message.sectionId)}`, message as unknown as LiveChange);
      break;
    case 'workspace':
      notify(`W:${String(message.workspaceId)}`, message as unknown as LiveWorkspaceChange);
      break;
    case 'viewers':
      notify(`I:${String(message.issueId)}`, { type: 'viewers', viewers: message.viewers as LiveViewer[] });
      break;
    case 'doc.state':
    case 'doc.update':
    case 'doc.ack':
    case 'doc.awareness':
    case 'doc.gone':
    case 'doc.reset':
    case 'error':
    case 'revoked':
      if (typeof message.issueId === 'string') docs.get(message.issueId)?.listener(message as DocMessage);
      // Without a section or an issue it is the workspace itself: the person is no longer a member.
      else if (message.sectionId == null) workspaceRevoked();
      break;
    default:
      // `error` and `revoked` leave nothing to do here: the page keeps working without live updates.
      break;
  }
}

/** The server dropped the workspace subscription: tell its followers, who load what they show again. */
function workspaceRevoked(): void {
  subscriptions.forEach((subscription, key) => {
    if (subscription.topic === 'WORKSPACE') notify(key, { type: 'workspace', workspaceId: subscription.workspaceId, action: 'access.revoked', actorId: null });
  });
}

function scheduleReconnect(): void {
  if (retryTimer !== undefined || isIdle() || !hasSession()) return;
  const delay = nextRetryMs ?? RETRY_DELAYS_MS[Math.min(retries, RETRY_DELAYS_MS.length - 1)];
  nextRetryMs = null;
  retries += 1;
  retryTimer = window.setTimeout(() => {
    retryTimer = undefined;
    connect();
  }, delay);
}

function connect(): void {
  if (socket !== null || isIdle() || !hasSession()) return;
  const opened = new WebSocket(address());
  socket = opened;
  isReady = false;
  opened.onopen = () => void signIn(opened);
  opened.onmessage = (event: MessageEvent) => handleMessage(event.data);
  opened.onclose = (event: CloseEvent) => {
    if (socket !== opened) return;
    socket = null;
    isReady = false;
    docs.forEach((entry) => entry.listener({ type: 'disconnected' }));
    window.clearTimeout(renewTimer);
    if (event.code === CLOSE_LIMIT_REACHED) nextRetryMs = LIMIT_RETRY_MS;
    // Code 4401 asks for a new sign-in: the next attempt takes a fresh token, like every other attempt.
    if (event.code !== CLOSE_NOT_SIGNED_IN || hasSession()) scheduleReconnect();
  };
}

/** Closes the connection and forgets who was following what (sign-out). */
export function closeLive(): void {
  window.clearTimeout(retryTimer);
  window.clearTimeout(renewTimer);
  retryTimer = undefined;
  const closing = socket;
  socket = null;
  isReady = false;
  hasBeenReady = false;
  retries = 0;
  subscriptions.clear();
  docs.clear();
  closing?.close();
}

onSessionEnded(closeLive);

function follow(subscription: Omit<Subscription, 'listeners'>, listener: Listener): () => void {
  const key = keyOf(subscription);
  let entry = subscriptions.get(key);
  if (!entry) {
    entry = { ...subscription, listeners: new Set() };
    subscriptions.set(key, entry);
    if (isReady) sendSubscribe(entry, 'subscribe');
  }
  entry.listeners.add(listener);
  connect();

  return () => {
    const current = subscriptions.get(key);
    if (!current) return;
    current.listeners.delete(listener);
    if (current.listeners.size > 0) return;
    subscriptions.delete(key);
    if (isReady) sendSubscribe(current, 'unsubscribe');
    closeWhenIdle();
  };
}

function closeWhenIdle(): void {
  if (!isIdle()) return;
  window.clearTimeout(retryTimer);
  retryTimer = undefined;
  const closing = socket;
  socket = null;
  isReady = false;
  hasBeenReady = false;
  window.clearTimeout(renewTimer);
  closing?.close();
}

/** Hears about the workspace-level changes (sections, roles, members, invitations, settings). Returns how to stop. */
export function followWorkspace(workspaceId: string, listener: (event: WorkspaceEvent) => void): () => void {
  if (!hasSession()) return () => undefined;
  // The server sends a workspace subscription nothing but these two kinds.
  return follow({ topic: 'WORKSPACE', workspaceId }, listener as Listener);
}

/** Hears about every change in a section (issues, statuses, categories, files). Returns how to stop. */
export function followSection(workspaceId: string, sectionId: string, listener: Listener): () => void {
  if (!hasSession()) return () => undefined;
  return follow({ topic: 'SECTION', workspaceId, sectionId }, listener);
}

/** Hears who has the issue open. Returns how to stop. */
export function followIssue(workspaceId: string, sectionId: string, issueId: string, listener: Listener): () => void {
  if (!hasSession()) return () => undefined;
  return follow({ topic: 'ISSUE', workspaceId, sectionId, issueId }, listener);
}

export interface DocConnection {
  /** Sends a `doc.*` message about this issue (dropped while the connection is down: the next join catches up). */
  send: (message: Record<string, unknown>) => void;
  close: () => void;
}

/**
 * Takes part in the live text of an issue. The server is told at once when the connection is (again) ready, and the
 * listener hears every `doc.*` message about the issue, `error` and `revoked`, and `disconnected` when the
 * connection is lost.
 */
export function openDoc(workspaceId: string, sectionId: string, issueId: string, clientId: number, listener: DocListener): DocConnection {
  const entry: DocEntry = { workspaceId, sectionId, clientId, listener };
  if (!hasSession()) return { send: () => undefined, close: () => undefined };
  docs.set(issueId, entry);
  if (isReady) sendJoin(issueId, entry);
  connect();

  return {
    send: (message) => {
      if (isReady && docs.get(issueId) === entry) sendJson({ ...message, issueId });
    },
    close: () => {
      if (docs.get(issueId) !== entry) return;
      if (isReady) sendJson({ type: 'doc.leave', issueId });
      docs.delete(issueId);
      closeWhenIdle();
    },
  };
}
