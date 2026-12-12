import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ISSUE_KEY_PATTERN } from '../../utils/sectionKey';

/**
 * The side panel of an issue is driven by the URL: `?issue=IT-142`. `openKey` is the issue the URL asks for (null
 * when none or when `accepts` refuses it); `panelKey` is the issue the panel shows, which stays set while the panel
 * slides out. The other parameters of the URL are kept.
 *
 * @param accepts decides which keys may open the panel, for pages that only show one section.
 */
export function useIssuePanel(accepts?: (issueKey: string) => boolean) {
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get('issue');
  const requested = param !== null && ISSUE_KEY_PATTERN.test(param) ? param.toUpperCase() : null;
  const openKey = requested !== null && (accepts?.(requested) ?? true) ? requested : null;

  const [panelKey, setPanelKey] = useState(openKey);
  if (openKey !== null && openKey !== panelKey) setPanelKey(openKey);

  const open = (issueKey: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('issue', issueKey);
    setSearchParams(next);
  };

  const close = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('issue');
    setSearchParams(next, { replace: true });
  };

  return { openKey, panelKey, open, close };
}
