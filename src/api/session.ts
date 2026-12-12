// Whether somebody is signed in. The access token lives in serverSession.ts (in memory only); a session is
// restored from the refresh cookie when the page loads. Nothing is written to `localStorage` or the URL.

let signedIn = false;
const endListeners = new Set<() => void>();

/** Remembers that somebody is signed in (or that nobody is). */
export function setSessionActive(active: boolean): void {
  signedIn = active;
}

export function hasSession(): boolean {
  return signedIn;
}

/** Tells the app when the backend ended the session. Returns how to stop listening. */
export function onSessionEnded(listener: () => void): () => void {
  endListeners.add(listener);
  return () => {
    endListeners.delete(listener);
  };
}

export function endSession(): void {
  setSessionActive(false);
  endListeners.forEach((listener) => listener());
}
