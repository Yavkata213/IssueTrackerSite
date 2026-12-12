import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ShareIcon from '@mui/icons-material/Share';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ApiError,
  createPreset,
  getErrorMessage,
  getSharedPreset,
  listPresets,
  saveSharedPreset,
  updatePreset,
} from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { useNotice, LoadError, useLoad } from '../../components/common';
import { PageLayout } from '../../layout/PageLayout';
import type { Preset, PresetFilters, PresetGroupBy } from '../../types';
import { LIMITS } from '../../utils/limits';
import { WorkspaceIssuesView } from '../workspace-issues/WorkspaceIssuesView';
import { groupLabel, isBlank, sameSetup } from './presetSummary';
import { copyShareLink, SHARE_LINK_COPIED, SHARE_LINK_FAILED } from './shareLink';

/** Route entry for a preset of the user's own (`/presets/:presetId`) and for a shared link (`/presets/shared/:token`). */
export function PresetPage() {
  const { presetId, token } = useParams();
  const { workspace } = useWorkspace();
  return <PresetLoader key={`${workspace.id}:${presetId ?? ''}:${token ?? ''}`} presetId={presetId} shareToken={token} />;
}

function PresetLoader({ presetId, shareToken }: { presetId?: string; shareToken?: string }) {
  const { workspace, currentUser } = useWorkspace();
  // null: there is no such preset (deleted, or the link is not from this workspace).
  const { data: preset, error: loadError, reload } = useLoad<Preset | null>(() => {
    if (!shareToken) return listPresets(workspace.id).then((list) => list.find((candidate) => candidate.id === presetId) ?? null);
    return getSharedPreset(workspace.id, shareToken).catch((error: unknown) => {
      if (error instanceof ApiError && error.code === 'NOT_FOUND') return null;
      throw error;
    });
  }, [workspace.id, presetId, shareToken]);

  const breadcrumbs = [{ label: workspace.name }, { label: 'Presets' }];

  if (loadError) {
    return (
      <PageLayout breadcrumbs={breadcrumbs}>
        <LoadError message={loadError} onRetry={reload} />
      </PageLayout>
    );
  }
  if (preset === undefined) return <PageLayout breadcrumbs={breadcrumbs}>{null}</PageLayout>;
  if (preset === null) {
    return (
      <PageLayout breadcrumbs={breadcrumbs}>
        <Typography variant="h1" sx={{ pt: '34px' }}>
          Preset not found
        </Typography>
        <Typography color="text.secondary">
          It was deleted, or the link is not from this workspace. <Link to={paths.presets}>Back to presets</Link>
        </Typography>
      </PageLayout>
    );
  }
  // Your own preset opened through its share link is just your preset.
  if (shareToken && preset.ownerId === currentUser.id) return <Navigate to={paths.preset(preset.id)} replace />;
  return <PresetContent saved={preset} isShared={shareToken !== undefined} />;
}

function PresetContent({ saved, isShared }: { saved: Preset; isShared: boolean }) {
  const { workspace, currentUser } = useWorkspace();
  const navigate = useNavigate();
  const isOwner = saved.ownerId === currentUser.id;

  const [preset, setPreset] = useState(saved);
  const [filters, setFilters] = useState<PresetFilters>(saved.filters);
  const [groupBy, setGroupBy] = useState<PresetGroupBy | null>(saved.groupBy);
  const { setNotice, toast } = useNotice();
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveMenu, setSaveMenu] = useState<HTMLElement | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(preset.name);

  const changed = !sameSetup({ filters, groupBy }, preset);

  const run = (work: () => Promise<void>) => {
    setBusy(true);
    work()
      .catch((error: unknown) => setNotice(getErrorMessage(error)))
      .finally(() => setBusy(false));
  };

  const openCreated = (created: Preset) => navigate(paths.preset(created.id), { replace: true });

  const updateCurrent = () =>
    run(async () => {
      setPreset(await updatePreset(workspace.id, preset.id, { name: preset.name, filters, groupBy }));
    });

  const makeIntoNew = () =>
    run(async () => openCreated(await createPreset(workspace.id, { name: preset.name, filters, groupBy })));

  const saveForMe = () => run(async () => openCreated(await saveSharedPreset(workspace.id, preset.shareToken)));

  const share = () => {
    copyShareLink(preset)
      .then(() => setInfo(SHARE_LINK_COPIED))
      .catch(() => setNotice(SHARE_LINK_FAILED));
  };

  const finishRename = () => {
    setRenaming(false);
    const name = nameDraft.trim();
    if (!name || name === preset.name) {
      setNameDraft(preset.name);
      return;
    }
    // Renaming keeps the saved setup: unsaved filter changes stay unsaved.
    run(async () => {
      const renamed = await updatePreset(workspace.id, preset.id, { name, filters: preset.filters, groupBy: preset.groupBy });
      setPreset(renamed);
      setNameDraft(renamed.name);
    });
  };

  // Brand-new presets have nothing worth keeping: "Save changes" writes straight into them.
  const needsChoice = isOwner && !isBlank(preset.filters, preset.groupBy);

  let saveAction = null;
  if (changed && isOwner && needsChoice) {
    saveAction = (
      <>
        <Button variant="contained" disabled={busy} onClick={(event) => setSaveMenu(event.currentTarget)} sx={{ height: 40 }}>
          Save changes
        </Button>
        <Menu anchorEl={saveMenu} open={saveMenu !== null} onClose={() => setSaveMenu(null)}>
          <MenuItem
            onClick={() => {
              setSaveMenu(null);
              updateCurrent();
            }}
          >
            Update current
          </MenuItem>
          <MenuItem
            onClick={() => {
              setSaveMenu(null);
              makeIntoNew();
            }}
          >
            Make into new
          </MenuItem>
        </Menu>
      </>
    );
  } else if (changed && isOwner) {
    saveAction = (
      <Button variant="contained" disabled={busy} onClick={updateCurrent} sx={{ height: 40 }}>
        Save changes
      </Button>
    );
  } else if (changed) {
    saveAction = (
      <Button variant="contained" disabled={busy} onClick={makeIntoNew} sx={{ height: 40 }}>
        Save as new
      </Button>
    );
  } else if (!isOwner) {
    saveAction = (
      <Button variant="contained" disabled={busy} onClick={saveForMe} sx={{ height: 40 }}>
        Save to my presets
      </Button>
    );
  }

  return (
    <PageLayout breadcrumbs={[{ label: workspace.name }, { label: 'Presets' }, { label: preset.name }]}>
      <Box sx={{ pt: '34px', flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton component={Link} to={paths.presets} aria-label="Back to presets" size="small">
            <ArrowBackIcon />
          </IconButton>
          {renaming ? (
            <TextField
              autoFocus
              size="small"
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              onBlur={finishRename}
              onKeyDown={(event) => {
                if (event.key === 'Enter') finishRename();
                if (event.key === 'Escape') {
                  setNameDraft(preset.name);
                  setRenaming(false);
                }
              }}
              slotProps={{ htmlInput: { 'aria-label': 'Preset name', maxLength: LIMITS.presetName } }}
              sx={{ minWidth: 320 }}
            />
          ) : (
            <Typography
              variant="h1"
              component="h1"
              onClick={isOwner ? () => setRenaming(true) : undefined}
              title={isOwner ? 'Click to rename' : undefined}
              sx={{ cursor: isOwner ? 'text' : 'default', overflowWrap: 'anywhere' }}
            >
              {preset.name}
            </Typography>
          )}
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ ml: '44px' }}>
          Board view · Grouped by {groupLabel(groupBy)}
          {isShared && !isOwner ? ' · Shared with you' : ''}
        </Typography>
      </Box>
      <WorkspaceIssuesView
        filters={filters}
        onFiltersChange={setFilters}
        groupBy={groupBy}
        onGroupByChange={setGroupBy}
        actions={
          <>
            <Button variant="outlined" startIcon={<ShareIcon />} onClick={share} sx={{ height: 40 }}>
              Share
            </Button>
            {saveAction}
          </>
        }
      />
      {toast}
      <Snackbar open={info !== null} autoHideDuration={4000} onClose={() => setInfo(null)} message={info} />
    </PageLayout>
  );
}
