import { Collaboration } from '@tiptap/extension-collaboration';
import { CollaborationCaret } from '@tiptap/extension-collaboration-caret';
import { Image } from '@tiptap/extension-image';
import type { ImageOptions } from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import StarterKit from '@tiptap/starter-kit';
import type { EditorCollab } from './collab';
import { isSafeLinkUrl } from '../../utils/richText';

/**
 * An image of the text is always an attachment of the issue. It is parsed only from our own
 * markup (`data-attachment-id`), so an `<img>` pasted from a web page never becomes a picture
 * that loads from somewhere else.
 */
const AttachmentImage = Image.extend<ImageOptions & { resolveUrl: ((attachmentId: string) => Promise<string>) | null }>({
  addOptions() {
    return { inline: false, allowBase64: false, HTMLAttributes: {}, resize: false, resolveUrl: null };
  },
  addAttributes() {
    return {
      ...this.parent?.(),
      attachmentId: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-attachment-id'),
        renderHTML: (attributes: Record<string, unknown>) =>
          typeof attributes.attachmentId === 'string' ? { 'data-attachment-id': attributes.attachmentId } : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: 'img[data-attachment-id]' }];
  },
  // In a shared text the picture has no address (it would differ per person and per session): it is looked up by
  // its attachment id.
  addNodeView() {
    const { resolveUrl } = this.options;
    return ({ node }) => {
      const image = document.createElement('img');
      let shownFor: string | null = null;
      const show = (current: typeof node) => {
        image.alt = typeof current.attrs.alt === 'string' ? current.attrs.alt : '';
        const id = current.attrs.attachmentId as string | null;
        if (typeof current.attrs.src === 'string' && current.attrs.src !== '') {
          image.src = current.attrs.src;
          return;
        }
        if (!id || id === shownFor || !resolveUrl) return;
        shownFor = id;
        resolveUrl(id)
          .then((url) => {
            if (shownFor === id) image.src = url;
          })
          .catch(() => undefined);
      };
      show(node);
      return {
        dom: image,
        update: (updated) => {
          if (updated.type !== node.type) return false;
          show(updated);
          return true;
        },
      };
    };
  },
});

export function createExtensions(
  placeholder: string,
  collab?: EditorCollab | null,
  resolveImageUrl: ((attachmentId: string) => Promise<string>) | null = null,
) {
  return [
    StarterKit.configure({
      // The shared text has its own undo, which only takes back this person's changes.
      undoRedo: collab ? false : undefined,
      heading: { levels: [1, 2, 3] },
      link: {
        openOnClick: false,
        autolink: true,
        protocols: ['http', 'https', 'mailto'],
        isAllowedUri: (url: string) => isSafeLinkUrl(url),
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      },
    }),
    AttachmentImage.configure({ allowBase64: false, resolveUrl: resolveImageUrl }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    Placeholder.configure({ placeholder }),
    ...(collab
      ? [
          Collaboration.configure({ document: collab.doc }),
          CollaborationCaret.configure({ provider: { awareness: collab.awareness }, user: collab.user, render: renderCaret }),
        ]
      : []),
  ];
}

/** The cursor of another person: a thin line with their name above it (styled in RichTextEditor). */
function renderCaret(user: Record<string, unknown>): HTMLElement {
  const caret = document.createElement('span');
  caret.classList.add('collaboration-caret');
  caret.style.borderColor = String(user.color);

  const label = document.createElement('span');
  label.classList.add('collaboration-caret-label');
  label.style.backgroundColor = String(user.color);
  label.textContent = String(user.name);

  caret.append(label);
  return caret;
}
