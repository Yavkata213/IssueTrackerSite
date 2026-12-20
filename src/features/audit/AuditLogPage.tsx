import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { getWorkspaceAuditLog } from '../../api';
import { useWorkspace } from '../../app/workspaceContext';
import { PageLayout } from '../../layout/PageLayout';
import { hasPermission, PERMISSION } from '../../utils/permissions';
import { describeWorkspaceEntry } from './auditText';
import { AuditLogView } from './AuditLogView';

/** The audit log of the workspace: who changed what in its settings, roles, members, invitations and sections. */
export function AuditLogPage() {
  const { workspace } = useWorkspace();
  const canView = hasPermission(workspace.permissions, PERMISSION.workspaceSectionsAudit);

  return (
    <PageLayout breadcrumbs={[{ label: workspace.name }, { label: 'Audit log' }]}>
      <Box sx={{ pt: '34px', flexShrink: 0 }}>
        <Typography variant="h1" component="h1">
          Audit log
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {canView
            ? 'Who changed what in this workspace, newest first. Changes inside a section are in its own audit log.'
            : 'You do not have permission to see the audit log of this workspace.'}
        </Typography>
      </Box>
      {canView && (
        <Box sx={{ mt: 3, flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <AuditLogView
            // Another workspace starts the list over.
            resetKey={workspace.id}
            load={(before) => getWorkspaceAuditLog(workspace.id, before)}
            describe={describeWorkspaceEntry}
          />
        </Box>
      )}
    </PageLayout>
  );
}
