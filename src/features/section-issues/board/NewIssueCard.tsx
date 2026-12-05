import Box from '@mui/material/Box';
import InputBase from '@mui/material/InputBase';
import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { LIMITS } from '../../../utils/limits';

interface NewIssueCardProps {
  /** Creates the issue; a rejection keeps the card open (the page shows the error). */
  onCreate: (title: string) => Promise<void>;
  /** The card is finished: the issue was created or the person gave up. */
  onDone: () => void;
}

/** The card at the bottom of a column where the title of a new issue is typed. Enter creates, Escape cancels. */
export function NewIssueCard({ onCreate, onDone }: NewIssueCardProps) {
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = () => {
    const clean = title.trim();
    if (busy) return;
    if (clean === '') {
      onDone();
      return;
    }
    setBusy(true);
    onCreate(clean)
      .then(onDone)
      .catch(() => setBusy(false));
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      onDone();
    }
  };

  return (
    <Box
      ref={(node: HTMLDivElement | null) => node?.scrollIntoView({ block: 'nearest' })}
      sx={(theme) => ({
        flexShrink: 0,
        p: '12px',
        borderRadius: 2,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'primary.main',
        boxShadow: theme.shadows[1],
      })}
    >
      <InputBase
        autoFocus
        fullWidth
        multiline
        disabled={busy}
        placeholder="Issue title"
        value={title}
        onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (title.trim() === '') onDone();
        }}
        inputProps={{ maxLength: LIMITS.issueTitle, 'aria-label': 'Issue title' }}
        sx={{ fontSize: 14 }}
      />
    </Box>
  );
}
