// Files of the real backend (attachments, workspace logos). They need the access token, which an `<img>` or a
// link cannot send, so they are fetched like any other request and shown through object URLs (`blob:`).

import { serverRequest } from './serverSession';
import { onSessionEnded } from './session';

/** The Vite server and the backend both serve the API under this prefix; the request client adds it itself. */
const API_PREFIX = '/api';

const objectUrls = new Map<string, Promise<string>>();

/** True for the path of a file on the backend (`/api/...`), false for a URL that works as it is. */
export function isApiPath(value: string): boolean {
  return value.startsWith(`${API_PREFIX}/`);
}

/** The bytes of the file at an API path. */
export function fetchFile(apiPath: string): Promise<Blob> {
  return serverRequest<Blob>({ method: 'get', url: apiPath.slice(API_PREFIX.length), responseType: 'blob', timeout: 60_000 });
}

/**
 * An object URL for the file at an API path, to use as the `src` of a picture. One request per path however often
 * it is asked, and the URL stays valid until the person signs out.
 */
export function fileObjectUrl(apiPath: string): Promise<string> {
  let url = objectUrls.get(apiPath);
  if (!url) {
    url = fetchFile(apiPath).then((blob) => URL.createObjectURL(blob));
    objectUrls.set(apiPath, url);
    // A failed request is not kept: the next ask tries again.
    url.catch(() => objectUrls.delete(apiPath));
  }
  return url;
}

/** Remembers the object URL of a file this browser just uploaded, so the picture is not downloaded again. */
export function rememberFileUrl(apiPath: string, objectUrl: string): void {
  objectUrls.set(apiPath, Promise.resolve(objectUrl));
}

/** Forgets every object URL: the files belong to the person who was signed in. */
export function clearFileUrls(): void {
  for (const url of objectUrls.values()) {
    url.then((objectUrl) => URL.revokeObjectURL(objectUrl)).catch(() => undefined);
  }
  objectUrls.clear();
}

onSessionEnded(clearFileUrls);
