import type { RichTextDoc, RichTextNode } from '../types';

// Helpers for the rich-text documents of the issue description (ProseMirror JSON).

export const EMPTY_DOC: RichTextDoc = { type: 'doc', content: [{ type: 'paragraph' }] };

const MAX_DEPTH = 24;

/** Links in the text may only be web or mail links; `javascript:` and `data:` never pass. */
export function isSafeLinkUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:';
  } catch {
    return false;
  }
}

function visit(node: RichTextNode, depth: number, onNode: (node: RichTextNode) => void): void {
  if (depth > MAX_DEPTH) throw new Error('The text is nested too deeply.');
  onNode(node);
  for (const child of node.content ?? []) visit(child, depth + 1, onNode);
}

function mapNodes(node: RichTextNode, map: (node: RichTextNode) => RichTextNode | null): RichTextNode | null {
  const mapped = map(node);
  if (!mapped) return null;
  if (!mapped.content) return mapped;
  const content = mapped.content.flatMap((child) => {
    const next = mapNodes(child, map);
    return next ? [next] : [];
  });
  return { ...mapped, content };
}

/**
 * Document as stored -> document for the editor: every image gets the URL of its attachment as
 * `src`. An image whose attachment is unknown is dropped.
 */
export function withImageUrls(doc: RichTextDoc | null, urlById: ReadonlyMap<string, string>): RichTextDoc {
  if (!doc) return EMPTY_DOC;
  const result = mapNodes(doc, (node) => {
    if (node.type !== 'image') return node;
    const id = node.attrs?.attachmentId;
    const src = typeof id === 'string' ? urlById.get(id) : undefined;
    return src ? { ...node, attrs: { ...node.attrs, src } } : null;
  });
  return (result as RichTextDoc | null) ?? EMPTY_DOC;
}

/** Document from the editor -> document to store: images keep only their attachment id, never a URL. */
export function withoutImageUrls(doc: RichTextDoc): RichTextDoc {
  const result = mapNodes(doc, (node) => {
    if (node.type !== 'image') return node;
    const id = node.attrs?.attachmentId;
    if (typeof id !== 'string') return null;
    return { type: 'image', attrs: { attachmentId: id, alt: typeof node.attrs?.alt === 'string' ? node.attrs.alt : '' } };
  });
  return (result as RichTextDoc | null) ?? EMPTY_DOC;
}

/** True when the document has no text and no image (what the editor shows as empty). */
export function isEmptyDoc(doc: RichTextDoc | null): boolean {
  if (!doc) return true;
  let hasContent = false;
  visit(doc, 0, (node) => {
    if ((node.type === 'text' && (node.text ?? '').trim() !== '') || node.type === 'image' || node.type === 'table') {
      hasContent = true;
    }
  });
  return !hasContent;
}
