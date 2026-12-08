import { useEffect, useState } from 'react';
import { fileObjectUrl, isApiPath } from '../../api';
import { safeImageUrl } from '../../utils/urls';

/**
 * The URL to show a picture from. A file of the backend is fetched with the access token (an `<img>` cannot send
 * it) and shown through an object URL; until it has arrived, or when it cannot be fetched, there is no URL and the
 * caller shows its fallback. Any other URL is used as it is when it is safe to load.
 */
export function useFileUrl(url: string | null | undefined): string | undefined {
  const [loaded, setLoaded] = useState<{ source: string; objectUrl: string } | null>(null);

  useEffect(() => {
    if (!url || !isApiPath(url)) return;
    let cancelled = false;
    fileObjectUrl(url)
      .then((objectUrl) => {
        if (!cancelled) setLoaded({ source: url, objectUrl });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!url) return undefined;
  if (!isApiPath(url)) return safeImageUrl(url);
  return loaded?.source === url ? loaded.objectUrl : undefined;
}
