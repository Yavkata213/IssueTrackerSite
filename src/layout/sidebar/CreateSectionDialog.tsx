import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, createSection, getErrorMessage } from '../../api';
import { IconPicker } from '../../features/section-settings/general/IconPicker';
import type { Section } from '../../types';
import { LIMITS } from '../../utils/limits';
import { SECTION_ICON_NAMES } from '../../utils/sectionIcons';

interface CreateSectionDialogProps {
  open: boolean;
  workspaceId: string;
  onClose: () => void;
  onCreated: (section: Section) => void;
}

type FieldErrors = Partial<Record<'name' | 'key', string>>;

const KEY_PATTERN = /^[A-Z]{2,5}$/;

/** Name, key, icon and description of a new section. The person who creates it becomes its Admin. */
export function CreateSectionDialog({ open, workspaceId, onClose, onCreated }: CreateSectionDialogProps) {
  // Mounted only while open, so every opening starts with an empty form.
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <CreateSectionForm workspaceId={workspaceId} onClose={onClose} onCreated={onCreated} />
    </Dialog>
  );
}

function CreateSectionForm({ workspaceId, onClose, onCreated }: Omit<CreateSectionDialogProps, 'open'>) {
  const titleId = useId();
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [icon, setIcon] = useState<string>(SECTION_ICON_NAMES[0]);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const next: FieldErrors = {};
    if (name.trim() === '') next.name = 'Section name is required.';
    if (!KEY_PATTERN.test(key)) next.key = 'Use 2 to 5 capital letters.';
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    createSection(workspaceId, { name, key, icon, description })
      .then(onCreated)
      .catch((failure: unknown) => {
        if (failure instanceof ApiError && (failure.field === 'name' || failure.field === 'key')) {
          setErrors({ [failure.field]: failure.message });
        } else {
          setFormError(getErrorMessage(failure));
        }
        setBusy(false);
      });
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby={titleId}>
      <DialogTitle id={titleId}>Add a section</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {formError && (
          <Alert severity="error" role="alert">
            {formError}
          </Alert>
        )}
        <TextField
          label="Section name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={errors.name !== undefined}
          helperText={errors.name}
          fullWidth
          autoFocus
          margin="dense"
          slotProps={{ htmlInput: { maxLength: LIMITS.sectionName } }}
        />
        <TextField
          label="Section key"
          value={key}
          onChange={(event) => setKey(event.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5))}
          error={errors.key !== undefined}
          helperText={errors.key ?? '2–5 capital letters, unique in the workspace. Issue ids look like KEY-1.'}
          sx={{ width: 260 }}
          slotProps={{ htmlInput: { maxLength: 5 } }}
        />
        <TextField
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          multiline
          minRows={2}
          fullWidth
          slotProps={{ htmlInput: { maxLength: LIMITS.sectionDescription } }}
        />
        <Box sx={{ overflowX: 'auto' }}>
          <IconPicker value={icon} onChange={setIcon} />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={busy}>
          {busy ? 'Adding…' : 'Add section'}
        </Button>
      </DialogActions>
    </form>
  );
}
