import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { useTheme } from '@mui/material/styles';
import TextField from '@mui/material/TextField';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, getErrorMessage } from '../../../api';
import type { Status } from '../../../types';
import { LIMITS } from '../../../utils/limits';
import { ColorSwatches } from '../../section-settings/category/ColorSwatches';

interface StatusEditDialogProps {
  /** The status being edited; null keeps the dialog closed. */
  status: Status | null;
  /** Saves the new values; a rejection is shown in the dialog. */
  onSave: (status: Status, values: { name: string; color: string }) => Promise<void>;
  onClose: () => void;
}

/** Name and colour of one status, opened from the column menu. */
export function StatusEditDialog({ status, onSave, onClose }: StatusEditDialogProps) {
  // Mounted only while open, so every opening starts from the status as it is now.
  return (
    <Dialog open={status !== null} onClose={onClose} maxWidth="xs" fullWidth>
      {status && <StatusEditForm status={status} onSave={onSave} onClose={onClose} />}
    </Dialog>
  );
}

function StatusEditForm({ status, onSave, onClose }: { status: Status } & Omit<StatusEditDialogProps, 'status'>) {
  const titleId = useId();
  const [name, setName] = useState(status.name);
  const { palette } = useTheme();
  const [color, setColor] = useState(status.color ?? palette.categoryColors[0]);
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    if (name.trim() === '') {
      setNameError('Status name is required.');
      return;
    }
    setNameError(null);
    setBusy(true);
    onSave(status, { name: name.trim(), color })
      .then(onClose)
      .catch((failure: unknown) => {
        if (failure instanceof ApiError && failure.field === 'name') {
          setNameError(failure.message);
        } else {
          setFormError(getErrorMessage(failure));
        }
        setBusy(false);
      });
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby={titleId}>
      <DialogTitle id={titleId}>Edit status</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {formError && (
          <Alert severity="error" role="alert">
            {formError}
          </Alert>
        )}
        <TextField
          label="Status name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={nameError !== null}
          helperText={nameError}
          fullWidth
          autoFocus
          margin="dense"
          slotProps={{ htmlInput: { maxLength: LIMITS.statusName } }}
        />
        <ColorSwatches value={color} onChange={setColor} disabled={busy} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </DialogActions>
    </form>
  );
}
