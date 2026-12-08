import { useEffect, useRef } from 'react';
import { followSection } from '../../api';
import type { LiveEvent } from '../../api';

/**
 * Calls `onEvent` for every change in the section made while the page is open (and `reconnected` after a lost
 * connection). Does nothing for the demo accounts. The newest `onEvent` is always the one called.
 */
export function useLiveSection(workspaceId: string, sectionId: string | undefined, onEvent: (event: LiveEvent) => void) {
  const latest = useRef(onEvent);
  useEffect(() => {
    latest.current = onEvent;
  });

  useEffect(() => {
    if (!sectionId) return undefined;
    return followSection(workspaceId, sectionId, (event) => latest.current(event));
  }, [workspaceId, sectionId]);
}
