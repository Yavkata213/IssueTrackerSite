import { getSchema } from '@tiptap/core';
import { prosemirrorJSONToYXmlFragment, yXmlFragmentToProseMirrorRootNode } from '@tiptap/y-tiptap';
import type { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import type { RichTextDoc } from '../../types';
import { EMPTY_DOC, isEmptyDoc, withoutImageUrls } from '../../utils/richText';
import { createExtensions } from './editorExtensions';

/** The name of the shared text inside the Yjs document (the default of the collaboration extension). */
export const DOC_FIELD = 'default';

/**
 * The Yjs client number every browser uses to turn the stored JSON text into its first update. With the same number
 * and the same text every browser makes the same bytes, so browsers that seed at the same moment add the text
 * once, not twice.
 */
const SEED_CLIENT_ID = 1;

/** What the editor needs to edit a shared text and show the cursors of the others. */
export interface EditorCollab {
  doc: Y.Doc;
  awareness: Awareness;
  /** Shown beside this person's cursor for the others. */
  user: { name: string; color: string };
}

const schema = getSchema(createExtensions(''));

/** The update that creates the text `doc` in an empty Yjs document. */
export function seedUpdate(doc: RichTextDoc): Uint8Array {
  const seed = new Y.Doc();
  seed.clientID = SEED_CLIENT_ID;
  prosemirrorJSONToYXmlFragment(schema, doc, seed.getXmlFragment(DOC_FIELD));
  const update = Y.encodeStateAsUpdate(seed);
  seed.destroy();
  return update;
}

/** The text of a Yjs document as it is stored: pictures by attachment id, `null` when there is nothing. */
export function storedText(doc: Y.Doc): RichTextDoc | null {
  const json = yXmlFragmentToProseMirrorRootNode(doc.getXmlFragment(DOC_FIELD), schema).toJSON() as RichTextDoc;
  const text = withoutImageUrls(json.type === 'doc' ? json : EMPTY_DOC);
  return isEmptyDoc(text) ? null : text;
}
