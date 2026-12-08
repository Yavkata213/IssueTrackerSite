// The shared description of an issue: a Yjs document that every browser with the issue open edits together, and
// the cursors of the people editing it. The backend only stores and hands on the binary updates (it never reads
// them) and keeps the JSON text of the description up to date from what a browser sends as a snapshot.
//
// Protocol (see api/live.ts for the connection): `doc.join` answers with `doc.state` (every stored update and
// whether this person may edit). Our changes go out as `doc.update`, the others' come in as `doc.update`.
// Cursors travel as `doc.awareness`, a cursor that is gone as `doc.gone`.

import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness';
import * as Y from 'yjs';
import type { RichTextDoc } from '../types';
import type { DocMessage } from './live';
import { openDoc } from './live';

/** Updates of our own are sent together when they come within this time. */
const SEND_DELAY_MS = 60;
const AWARENESS_DELAY_MS = 100;
/** The text is saved as JSON this long after the last change of this browser. */
const SNAPSHOT_DELAY_MS = 1_500;
/** When this many updates are stored, the first browser to join replaces them by one. */
const COMPACT_FROM_UPDATES = 40;
/** The size of an update that holds nothing. */
const EMPTY_UPDATE_BYTES = 2;

const REMOTE = 'remote';
const SEED = 'seed';

export interface LiveDocUser {
  name: string;
  color: string;
}

export interface LiveDocOptions {
  workspaceId: string;
  sectionId: string;
  issueId: string;
  /** The stored JSON text as the page loaded it: used when the server sends no newer one to start the shared text. */
  storedText: RichTextDoc | null;
  /** The update that creates `text` in an empty document. Every browser must make the same bytes. */
  seed: (text: RichTextDoc) => Uint8Array;
  /** The text of the document as it is stored (`null` when empty). */
  toStoredText: (doc: Y.Doc) => RichTextDoc | null;
  user: LiveDocUser;
  /** The shared text is loaded (again, after the connection came back). `canEdit` is whether this person may change it. */
  onReady: (canEdit: boolean) => void;
  /** The text was replaced on the server (a version was restored): open it again. */
  onReset: () => void;
  /** The connection is lost (the text is kept; it catches up when the connection is back). */
  onDisconnected: () => void;
  /** The server refused something, or this person lost access (`gone`). */
  onProblem: (message: string, gone: boolean) => void;
}

export interface LiveDocHandle {
  doc: Y.Doc;
  awareness: Awareness;
  close: () => void;
}

const encode = (bytes: Uint8Array): string => {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
};

const decode = (text: string): Uint8Array => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

export function openLiveDoc(options: LiveDocOptions): LiveDocHandle {
  const doc = new Y.Doc();
  const awareness = new Awareness(doc);
  awareness.setLocalStateField('user', options.user);

  let isReady = false;
  let canEdit = false;
  let pending: Uint8Array[] = [];
  let sendTimer: number | undefined;
  let awarenessTimer: number | undefined;
  let snapshotTimer: number | undefined;
  let closed = false;

  const connection = openDoc(options.workspaceId, options.sectionId, options.issueId, doc.clientID, handle);

  function sendPending(): void {
    sendTimer = undefined;
    if (pending.length === 0) return;
    const merged = Y.mergeUpdates(pending);
    pending = [];
    connection.send({ type: 'doc.update', update: encode(merged) });
  }

  function sendAwareness(): void {
    awarenessTimer = undefined;
    if (!isReady) return;
    connection.send({ type: 'doc.awareness', update: encode(encodeAwarenessUpdate(awareness, [doc.clientID])) });
  }

  function saveSnapshot(): void {
    snapshotTimer = undefined;
    if (isReady && canEdit) connection.send({ type: 'doc.snapshot', json: options.toStoredText(doc) });
  }

  doc.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin === REMOTE || origin === SEED || !isReady || !canEdit) return;
    pending.push(update);
    sendTimer ??= window.setTimeout(sendPending, SEND_DELAY_MS);
    window.clearTimeout(snapshotTimer);
    snapshotTimer = window.setTimeout(saveSnapshot, SNAPSHOT_DELAY_MS);
  });

  awareness.on('update', (_change: unknown, origin: unknown) => {
    if (origin === REMOTE) return;
    awarenessTimer ??= window.setTimeout(sendAwareness, AWARENESS_DELAY_MS);
  });

  function removeOthers(): void {
    const others = [...awareness.getStates().keys()].filter((clientId) => clientId !== doc.clientID);
    removeAwarenessStates(awareness, others, REMOTE);
  }

  function applyState(updates: string[], seq: number, editable: boolean, description: RichTextDoc | null): void {
    canEdit = editable;
    const stored = updates.map(decode);
    stored.forEach((update) => Y.applyUpdate(doc, update, REMOTE));

    // Nobody has edited live yet: the text starts from the stored JSON.
    const startText = description ?? options.storedText;
    if (stored.length === 0 && startText) Y.applyUpdate(doc, options.seed(startText), SEED);

    if (editable) {
      // Whatever the server does not have yet (the seed, or changes made while the connection was down).
      const known = stored.length > 0 ? Y.encodeStateVectorFromUpdate(Y.mergeUpdates(stored)) : undefined;
      const missing = Y.encodeStateAsUpdate(doc, known);
      if (missing.length > EMPTY_UPDATE_BYTES) connection.send({ type: 'doc.update', update: encode(missing) });
      pending = [];

      if (stored.length >= COMPACT_FROM_UPDATES) {
        connection.send({ type: 'doc.compact', upTo: seq, update: encode(Y.encodeStateAsUpdate(doc)) });
      }
    }

    isReady = true;
    sendAwareness();
    options.onReady(editable);
  }

  function applyCursors(update: string): void {
    const before = new Set(awareness.getStates().keys());
    applyAwarenessUpdate(awareness, decode(update), REMOTE);
    // Somebody new: tell them where our cursor is now instead of making them wait for our next move.
    if ([...awareness.getStates().keys()].some((clientId) => !before.has(clientId))) sendAwareness();
  }

  function handle(message: DocMessage): void {
    if (closed) return;
    switch (message.type) {
      case 'doc.state':
        applyState(
          message.updates as string[],
          message.seq as number,
          message.canEdit === true,
          (message.description as RichTextDoc | null) ?? null,
        );
        break;
      case 'doc.update':
        Y.applyUpdate(doc, decode(message.update as string), REMOTE);
        break;
      case 'doc.awareness':
        applyCursors(message.update as string);
        break;
      case 'doc.gone':
        removeAwarenessStates(awareness, [message.clientId as number], REMOTE);
        break;
      case 'doc.reset':
        // What this browser still holds is the replaced text: nothing of it may be sent any more.
        isReady = false;
        pending = [];
        window.clearTimeout(sendTimer);
        window.clearTimeout(snapshotTimer);
        options.onReset();
        break;
      case 'disconnected':
        isReady = false;
        removeOthers();
        options.onDisconnected();
        break;
      case 'revoked':
        options.onProblem('You no longer have access to this text.', true);
        break;
      case 'error':
        options.onProblem(String(message.message ?? 'The text could not be saved.'), false);
        break;
      default:
        break;
    }
  }

  return {
    doc,
    awareness,
    close: () => {
      if (closed) return;
      window.clearTimeout(sendTimer);
      window.clearTimeout(awarenessTimer);
      window.clearTimeout(snapshotTimer);
      // What was typed in the last moments still reaches the others and the stored text.
      if (isReady && canEdit) {
        sendPending();
        saveSnapshot();
      }
      closed = true;
      connection.close();
      awareness.destroy();
      doc.destroy();
    },
  };
}
