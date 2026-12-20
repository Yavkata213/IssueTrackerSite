import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ApiError, getErrorMessage } from '../../api';

interface PasswordConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  /** Needed before the button works, such as the person who gets the workspace. */
  extraReady?: boolean;
  /** Fields above the password, such as a member picker. */
  children?: ReactNode;
  /** Does the deed with the typed password. A refusal (an `ApiError`) is shown in the dialog. */
  onConfirm: (password: string) => Promise<void>;
  onClose: () => void;
}

/**
 * Asks for the account password again before something that cannot be undone. A wrong password is shown under the
 * field; any other refusal is shown above it. The dialog closes through `onClose`, which the caller calls after
 * `onConfirm` has succeeded.
 */
export function PasswordConfirmDialog({
  title,
  message,
  confirmLabel,
  extraReady = true,
  children,
  onConfirm,
  onClose,
}: PasswordConfirmDialogProps) {
  const titleId = useId();
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy || password === '' || !extraReady) return;
    setBusy(true);
    setPasswordError(null);
    setFailure(null);
    onConfirm(password)
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.field === 'password') setPasswordError(error.message);
        else setFailure(getErrorMessage(error));
      })
      .finally(() => setBusy(false));
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} aria-labelledby={titleId} maxWidth="xs" fullWidth>
      <form onSubmit={submit}>
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <DialogContentText>{message}</DialogContentText>
          {failure && <Alert severity="error">{failure}</Alert>}
          {children}
          <TextField
            type="password"
            label="Your password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setPasswordError(null);
            }}
            error={passwordError !== null}
            helperText={passwordError ?? ' '}
            disabled={busy}
            fullWidth
            autoFocus
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" color="error" disabled={busy || password === '' || !extraReady}>
            {confirmLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
