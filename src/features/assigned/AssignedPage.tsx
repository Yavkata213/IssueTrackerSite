import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPreset, EMPTY_PRESET_FILTERS, getErrorMessage } from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { useNotice } from '../../components/common';
import { PageLayout } from '../../layout/PageLayout';
import type { PresetFilters, PresetGroupBy } from '../../types';
import { WorkspaceIssuesView } from '../workspace-issues/WorkspaceIssuesView';

const TITLE = 'Assigned to you';

/** Route entry. Starts over when the workspace changes. */
export function AssignedPage() {
  const { workspace } = useWorkspace();
  return <AssignedContent key={workspace.id} />;
}

/**
 * The issues assigned to the person, from every section they see: a built-in preset (assignee = me, grouped by
 * due date) that is not stored. Filters can be changed here; "Save as preset" keeps them as a preset of their own.
 */
function AssignedContent() {
  const { workspace, currentUser } = useWorkspace();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<PresetFilters>({ ...EMPTY_PRESET_FILTERS, assigneeIds: [currentUser.id] });
  const [groupBy, setGroupBy] = useState<PresetGroupBy | null>('dueDate');
  const { setNotice, toast } = useNotice();
  const [saving, setSaving] = useState(false);

  // The person is always the assignee here: the filters cannot widen that.
  const changeFilters = (next: PresetFilters) => setFilters({ ...next, assigneeIds: [currentUser.id] });

  const saveAsPreset = () => {
    setSaving(true);
    createPreset(workspace.id, { name: TITLE, filters, groupBy })
      .then((preset) => navigate(paths.preset(preset.id)))
      .catch((error: unknown) => {
        setNotice(getErrorMessage(error));
        setSaving(false);
      });
  };

  return (
    <PageLayout breadcrumbs={[{ label: workspace.name }, { label: TITLE }]}>
      <Box sx={{ pt: '34px', flexShrink: 0 }}>
        <Typography variant="h1" component="h1">
          {TITLE}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Open issues assigned to you in every section you can see.
        </Typography>
      </Box>
      <WorkspaceIssuesView
        filters={filters}
        onFiltersChange={changeFilters}
        groupBy={groupBy}
        onGroupByChange={setGroupBy}
        hideOnlyMine
        actions={
          <Button variant="outlined" onClick={saveAsPreset} disabled={saving} sx={{ height: 40 }}>
            Save as preset
          </Button>
        }
      />
      {toast}
    </PageLayout>
  );
}
