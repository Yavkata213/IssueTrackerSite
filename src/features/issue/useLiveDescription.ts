import { useEffect, useMemo, useState } from 'react';
import { isServerSession, openLiveDoc } from '../../api';
import type { LiveDocHandle } from '../../api';
import type { EditorCollab } from '../../components/editor';
import { seedUpdate, storedText } from '../../components/editor';
import type { RichTextDoc, User } from '../../types';
import { getAvatarColorIndex } from '../../utils/avatar';

/** Colours of the cursors, dark enough for the white name above them. */
const CURSOR_COLORS = ['#c2410c', '#0f766e', '#7c3aed', '#be123c', '#1d4ed8', '#4d7c0f', '#a21caf', '#b45309'];

export interface LiveDescription {
  /** The shared text, once it is loaded; `null` until then and for demo accounts (no live text). */
  collab: EditorCollab | null;
  /** Whether this person may change the text; known with `collab`. */
  canEdit: boolean;
  /** The connection to the shared text is down: changes are kept and sent when it is back. */
  offline: boolean;
}

/**
 * Opens the shared description of an issue while the page shows it. `storedText` is read once, to start the shared
 * text when nobody has edited it live yet. `onProblem` hears refusals (a text the server did not accept).
 */
export function useLiveDescription(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  storedDescription: RichTextDoc | null,
  user: User,
  onProblem: (message: string) => void,
): LiveDescription {
  const [live, setLive] = useState<{ handle: LiveDocHandle; user: EditorCollab['user'] } | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [offline, setOffline] = useState(false);
  // Counts the times the text was replaced on the server: each one opens it again.
  const [generation, setGeneration] = useState(0);
  const enabled = isServerSession();

  useEffect(() => {
    if (!enabled) return undefined;
    const cursorUser = { name: user.displayName, color: CURSOR_COLORS[getAvatarColorIndex(user.id, CURSOR_COLORS.length)] };
    const handle: LiveDocHandle = openLiveDoc({
      workspaceId,
      sectionId,
      issueId,
      storedText: storedDescription,
      seed: seedUpdate,
      toStoredText: storedText,
      user: cursorUser,
      onReady: (editable) => {
        setLive((current) => current ?? { handle, user: cursorUser });
        setCanEdit(editable);
        setOffline(false);
      },
      onReset: () => {
        setLive(null);
        setGeneration((count) => count + 1);
      },
      onDisconnected: () => setOffline(true),
      onProblem: (message) => onProblem(message),
    });
    return () => {
      handle.close();
      setLive(null);
      setOffline(false);
    };
    // The stored text and the callbacks are read when the text is opened; a new issue opens another text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, workspaceId, sectionId, issueId, user.id, generation]);

  // One object per opened text: the editor is rebuilt when it changes.
  const collab = useMemo<EditorCollab | null>(
    () => (live ? { doc: live.handle.doc, awareness: live.handle.awareness, user: live.user } : null),
    [live],
  );

  return { collab, canEdit: collab !== null && canEdit, offline };
}
