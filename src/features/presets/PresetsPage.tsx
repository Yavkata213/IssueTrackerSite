import AddIcon from '@mui/icons-material/Add';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  createPreset,
  deletePreset,
  duplicatePreset,
  EMPTY_PRESET_FILTERS,
  getErrorMessage,
  listPresets,
  updatePreset,
} from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { ConfirmDialog, useNotice, LoadError, useLoad } from '../../components/common';
import { PageLayout } from '../../layout/PageLayout';
import type { Preset } from '../../types';
import { formatTimeAgo } from '../../utils/dates';
import { LIMITS } from '../../utils/limits';
import { filterLabels, groupLabel } from './presetSummary';
import { copyShareLink, SHARE_LINK_COPIED, SHARE_LINK_FAILED } from './shareLink';

/** Chips shown per preset; the rest is "+N". */
const VISIBLE_CHIPS = 2;
const COLUMNS = 'minmax(180px, 1.4fr) minmax(220px, 2fr) 140px 150px 48px';

/** Route entry. Starts over when the workspace changes. */
export function PresetsPage() {
  const { workspace } = useWorkspace();
  return <PresetsContent key={workspace.id} />;
}

function PresetsContent() {
  const { workspace, currentUser, sections } = useWorkspace();
  const navigate = useNavigate();
  const { setNotice, toast } = useNotice();
  const [info, setInfo] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ anchor: HTMLElement; preset: Preset } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [deleting, setDeleting] = useState<Preset | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: loaded, error: loadError, reload, setData: setPresets } = useLoad(() => listPresets(workspace.id), [workspace.id]);
  const presets = loaded ?? null;

  const fail = useCallback((error: unknown) => setNotice(getErrorMessage(error)), [setNotice]);

  const create = () => {
    setBusy(true);
    createPreset(workspace.id, { name: 'New preset', filters: EMPTY_PRESET_FILTERS, groupBy: null })
      .then((created) => navigate(paths.preset(created.id)))
      .catch(fail)
      .finally(() => setBusy(false));
  };

  const startRename = (preset: Preset) => {
    setNameDraft(preset.name);
    setRenamingId(preset.id);
  };

  const finishRename = (preset: Preset) => {
    setRenamingId(null);
    const name = nameDraft.trim();
    if (!name || name === preset.name) return;
    updatePreset(workspace.id, preset.id, { name, filters: preset.filters, groupBy: preset.groupBy })
      .then((renamed) => setPresets((prev) => prev?.map((p) => (p.id === renamed.id ? renamed : p)) ?? prev))
      .catch(fail);
  };

  const duplicate = (preset: Preset) =>
    duplicatePreset(workspace.id, preset.id)
      .then((copy) => setPresets((prev) => (prev ? [copy, ...prev] : prev)))
      .catch(fail);

  const copyLink = (preset: Preset) =>
    copyShareLink(preset)
      .then(() => setInfo(SHARE_LINK_COPIED))
      .catch(() => setNotice(SHARE_LINK_FAILED));

  const confirmDelete = () => {
    if (!deleting) return;
    const target = deleting;
    setBusy(true);
    deletePreset(workspace.id, target.id)
      .then(() => setPresets((prev) => prev?.filter((p) => p.id !== target.id) ?? prev))
      .catch(fail)
      .finally(() => {
        setBusy(false);
        setDeleting(null);
      });
  };

  const breadcrumbs = [{ label: workspace.name }, { label: 'Presets' }];

  if (loadError) {
    return (
      <PageLayout breadcrumbs={breadcrumbs}>
        <LoadError message={loadError} onRetry={reload} />
      </PageLayout>
    );
  }

  return (
    <PageLayout breadcrumbs={breadcrumbs}>
      <Box sx={{ pt: '34px', flexShrink: 0, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="h1" component="h1">
            Presets
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Saved filters of the issues of this workspace. Share one with a link.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={create} disabled={busy} sx={{ height: 40 }}>
          New preset
        </Button>
      </Box>

      <Box sx={{ mt: 3, pb: '34px', flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {presets !== null && presets.length === 0 && (
          <Typography color="text.secondary">You have no presets yet. Create one to save a set of filters.</Typography>
        )}
        {presets !== null && presets.length > 0 && (
          <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2 }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: COLUMNS,
                alignItems: 'center',
                gap: 2,
                px: 2,
                height: 44,
                borderBottom: 1,
                borderColor: 'divider',
                color: 'text.secondary',
              }}
            >
              <Typography variant="caption">Name</Typography>
              <Typography variant="caption">Filters</Typography>
              <Typography variant="caption">Group by</Typography>
              <Typography variant="caption">Last updated</Typography>
              <span />
            </Box>
            {presets.map((preset) => {
              const labels = filterLabels(preset.filters, sections, currentUser.id);
              const rest = labels.length - VISIBLE_CHIPS;
              return (
                <Box
                  key={preset.id}
                  onClick={() => renamingId !== preset.id && navigate(paths.preset(preset.id))}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: COLUMNS,
                    alignItems: 'center',
                    gap: 2,
                    px: 2,
                    minHeight: 56,
                    cursor: 'pointer',
                    borderBottom: 1,
                    borderColor: 'divider',
                    '&:last-of-type': { borderBottom: 0 },
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  {renamingId === preset.id ? (
                    <TextField
                      autoFocus
                      size="small"
                      value={nameDraft}
                      onClick={(event) => event.stopPropagation()}
                      onChange={(event) => setNameDraft(event.target.value)}
                      onBlur={() => finishRename(preset)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') finishRename(preset);
                        if (event.key === 'Escape') setRenamingId(null);
                      }}
                      slotProps={{ htmlInput: { 'aria-label': 'Preset name', maxLength: LIMITS.presetName } }}
                    />
                  ) : (
                    <Typography variant="body2" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>
                      {preset.name}
                    </Typography>
                  )}
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                    {labels.slice(0, VISIBLE_CHIPS).map((label) => (
                      <Chip key={label} size="small" variant="outlined" label={label} />
                    ))}
                    {rest > 0 && <Chip size="small" variant="outlined" label={`+${rest}`} />}
                    {labels.length === 0 && (
                      <Typography variant="body2" color="text.secondary">
                        No filters
                      </Typography>
                    )}
                  </Box>
                  <Typography variant="body2">{groupLabel(preset.groupBy)}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {formatTimeAgo(preset.updatedAt)}
                  </Typography>
                  <IconButton
                    size="small"
                    aria-label={`${preset.name} menu`}
                    aria-haspopup="menu"
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenu({ anchor: event.currentTarget, preset });
                    }}
                  >
                    <MoreVertIcon />
                  </IconButton>
                </Box>
              );
            })}
          </Box>
        )}
      </Box>

      <Menu anchorEl={menu?.anchor ?? null} open={menu !== null} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            if (menu) startRename(menu.preset);
            setMenu(null);
          }}
        >
          Rename
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menu) void duplicate(menu.preset);
            setMenu(null);
          }}
        >
          Duplicate
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menu) void copyLink(menu.preset);
            setMenu(null);
          }}
        >
          Copy share link
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menu) setDeleting(menu.preset);
            setMenu(null);
          }}
          sx={{ color: 'error.main' }}
        >
          Delete
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete preset"
        message={`Delete “${deleting?.name ?? ''}”? Links that were shared stop working.`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
      {toast}
      <Snackbar open={info !== null} autoHideDuration={4000} onClose={() => setInfo(null)} message={info} />
    </PageLayout>
  );
}
