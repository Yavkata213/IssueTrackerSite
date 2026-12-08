import { fetchFile, isApiPath } from '../../../api';
import type { Attachment } from '../../../types';
import { safeImageUrl } from '../../../utils/urls';

/** How long the browser keeps the downloaded file's object URL; the save has started long before. */
const REVOKE_AFTER_MS = 30_000;

/**
 * Saves a file of the issue. A file of the backend needs the access token, which a plain link cannot send, so it is
 * fetched first and saved from memory. Throws when the file cannot be fetched.
 */
export async function saveAttachment(attachment: Attachment): Promise<void> {
  const fromServer = isApiPath(attachment.downloadUrl);
  const url = fromServer ? URL.createObjectURL(await fetchFile(attachment.downloadUrl)) : safeImageUrl(attachment.downloadUrl);
  if (!url) throw new Error('The file cannot be downloaded.');

  const link = document.createElement('a');
  link.href = url;
  link.download = attachment.fileName;
  link.rel = 'noopener noreferrer';
  link.click();

  if (fromServer) setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}
