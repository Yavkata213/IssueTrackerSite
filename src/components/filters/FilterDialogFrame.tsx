import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import type { Dispatch, ReactNode } from 'react';
import { useState } from 'react';

interface FilterDialogFrameProps<T> {
  open: boolean;
  /** The filters in force; the draft starts from them whenever the dialog opens. */
  value: T;
  /** What "Clear all" turns the draft into. */
  cleared: (draft: T) => T;
  onApply: (value: T) => void;
  onClose: () => void;
  /** The filter groups. Changes go to the draft and apply when the person presses Apply. */
  children: (draft: T, setDraft: Dispatch<T>) => ReactNode;
}

/** The frame of a filter dialog: title, draft handling and the Clear all / Cancel / Apply buttons. */
export function FilterDialogFrame<T>({ open, value, cleared, onApply, onClose, children }: FilterDialogFrameProps<T>) {
  // The dialog stays mounted, so the draft starts over from the current filters whenever it opens.
  const [draft, setDraft] = useState(value);
  const [shownFor, setShownFor] = useState(open);
  if (open !== shownFor) {
    setShownFor(open);
    if (open) setDraft(value);
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Filter</DialogTitle>
      <DialogContent dividers>{children(draft, setDraft)}</DialogContent>
      <DialogActions>
        <Button onClick={() => setDraft(cleared(draft))} sx={{ mr: 'auto' }}>
          Clear all
        </Button>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => {
            onApply(draft);
            onClose();
          }}
        >
          Apply
        </Button>
      </DialogActions>
    </Dialog>
  );
}
