import { useEffect, useState } from 'react';
import { followIssue } from '../../api';
import type { LiveViewer } from '../../api';

/** Who has the issue open right now, yourself included (sorted by name). Empty for the demo accounts. */
export function useIssueViewers(workspaceId: string, sectionId: string | undefined, issueId: string | undefined): LiveViewer[] {
  const [viewers, setViewers] = useState<LiveViewer[]>([]);

  useEffect(() => {
    if (!sectionId || !issueId) return undefined;
    const stop = followIssue(workspaceId, sectionId, issueId, (event) => {
      if (event.type === 'viewers') setViewers(event.viewers);
    });
    return () => {
      stop();
      setViewers([]);
    };
  }, [workspaceId, sectionId, issueId]);

  return viewers;
}
