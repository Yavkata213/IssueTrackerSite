import SearchIcon from '@mui/icons-material/Search';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchIssues } from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { SectionIcon } from '../../components/common';
import type { IssueSearchResult } from '../../types';

const MAX_SECTIONS = 5;
const SEARCH_DELAY_MS = 200;

type Hit = { kind: 'section'; key: string; label: string; icon: string; to: string } | { kind: 'issue'; key: string; issue: IssueSearchResult; to: string };

/**
 * "Jump to…" field. Clicking it (or pressing Ctrl K) opens a dialog that searches the sections by name and the
 * issues by title or id, and opens the chosen one.
 */
export function JumpTo() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <ButtonBase
        onClick={() => setOpen(true)}
        aria-label="Jump to"
        aria-haspopup="dialog"
        sx={(theme) => ({
          flex: 1,
          minWidth: 0,
          height: 36,
          px: '12px',
          gap: 1,
          justifyContent: 'flex-start',
          borderRadius: 1,
          bgcolor: theme.palette.surface.field,
          color: 'text.secondary',
          fontSize: 14,
        })}
      >
        <SearchIcon sx={{ color: 'action.active' }} />
        <Box component="span" sx={{ flex: 1, textAlign: 'left' }}>
          Jump to…
        </Box>
        <Box
          component="kbd"
          sx={{
            px: 0.75,
            py: '1px',
            border: 1,
            borderColor: 'divider',
            borderRadius: 0.5,
            bgcolor: 'background.paper',
            font: 'inherit',
            fontSize: 11,
            whiteSpace: 'nowrap',
          }}
        >
          Ctrl K
        </Box>
      </ButtonBase>
      {open && <JumpToDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function JumpToDialog({ onClose }: { onClose: () => void }) {
  const { workspace, sections } = useWorkspace();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [issues, setIssues] = useState<IssueSearchResult[]>([]);
  const [active, setActive] = useState(0);

  const query = text.trim();

  // Issues come from the server, a moment after typing stops. Stale answers are dropped.
  useEffect(() => {
    if (!query) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchIssues(workspace.id, query)
        .then((result) => {
          if (!cancelled) setIssues(result);
        })
        .catch(() => {
          if (!cancelled) setIssues([]);
        });
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, workspace.id]);

  const hits = useMemo<Hit[]>(() => {
    if (!query) return [];
    const lower = query.toLowerCase();
    const sectionHits: Hit[] = sections
      .filter((section) => section.name.toLowerCase().includes(lower) || section.key.toLowerCase() === lower)
      .slice(0, MAX_SECTIONS)
      .map((section) => ({ kind: 'section', key: section.id, label: section.name, icon: section.icon, to: paths.section(section.key) }));
    const issueHits: Hit[] = issues.map((issue) => ({ kind: 'issue', key: issue.id, issue, to: paths.issue(issue.key) }));
    return [...sectionHits, ...issueHits];
  }, [query, sections, issues]);

  const choose = (hit: Hit | undefined) => {
    if (!hit) return;
    onClose();
    navigate(hit.to);
  };

  const sectionHits = hits.filter((hit) => hit.kind === 'section');
  const issueHits = hits.filter((hit) => hit.kind === 'issue');
  const rowSx = (index: number) => ({
    width: '100%',
    justifyContent: 'flex-start',
    gap: 1.5,
    px: 2,
    py: 1,
    textAlign: 'left',
    bgcolor: index === active ? 'action.selected' : 'transparent',
    '&:hover': { bgcolor: 'action.hover' },
  });

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: { position: 'absolute', top: '15%', m: 0 } } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, height: 56, borderBottom: 1, borderColor: 'divider' }}>
        <SearchIcon sx={{ color: 'action.active' }} />
        <InputBase
          autoFocus
          fullWidth
          placeholder="Search sections and issues…"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
            if (!event.target.value.trim()) setIssues([]);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, hits.length - 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === 'Enter') {
              choose(hits[active]);
            }
          }}
          slotProps={{ input: { 'aria-label': 'Jump to' } }}
        />
      </Box>
      <Box sx={{ maxHeight: 420, overflowY: 'auto', pb: 1 }}>
        {!query && (
          <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
            Type a section name, an issue title or an issue id such as SUP-5.
          </Typography>
        )}
        {query && hits.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
            Nothing found
          </Typography>
        )}
        {sectionHits.length > 0 && (
          <Typography variant="overline" color="text.secondary" sx={{ display: 'block', px: 2, pt: 1.5 }}>
            Sections
          </Typography>
        )}
        {sectionHits.map((hit) => {
          const index = hits.indexOf(hit);
          return (
            <ButtonBase key={hit.key} onClick={() => choose(hit)} onMouseEnter={() => setActive(index)} sx={rowSx(index)}>
              {hit.kind === 'section' && <SectionIcon name={hit.icon} sx={{ color: 'action.active' }} />}
              <span>{hit.kind === 'section' ? hit.label : ''}</span>
            </ButtonBase>
          );
        })}
        {issueHits.length > 0 && (
          <Typography variant="overline" color="text.secondary" sx={{ display: 'block', px: 2, pt: 1.5 }}>
            Issues
          </Typography>
        )}
        {issueHits.map((hit) => {
          const index = hits.indexOf(hit);
          return (
            <ButtonBase key={hit.key} onClick={() => choose(hit)} onMouseEnter={() => setActive(index)} sx={rowSx(index)}>
              {hit.kind === 'issue' && (
                <>
                  <Typography variant="caption" color="text.secondary" sx={{ minWidth: 56 }}>
                    {hit.issue.key}
                  </Typography>
                  <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: hit.issue.done ? 'line-through' : 'none' }}>
                    {hit.issue.title}
                  </Box>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {hit.issue.sectionName}
                  </Typography>
                </>
              )}
            </ButtonBase>
          );
        })}
      </Box>
    </Dialog>
  );
}
