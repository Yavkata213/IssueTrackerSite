const STORAGE_PREFIX = 'sidebar.expanded.';

/** Whether the sidebar group with this key was left open; remembered per browser. */
export function isGroupExpanded(storageKey: string): boolean {
  try {
    return localStorage.getItem(STORAGE_PREFIX + storageKey) === '1';
  } catch {
    return false;
  }
}

export function rememberGroupExpanded(storageKey: string, expanded: boolean): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + storageKey, expanded ? '1' : '0');
  } catch {
    // Storage may be blocked; the group still works, it just starts closed next time.
  }
}
