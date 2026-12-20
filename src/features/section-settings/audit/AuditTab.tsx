import Box from '@mui/material/Box';
import { getSectionAuditLog } from '../../../api';
import { thinScrollbar } from '../../../theme';
import { describeSectionEntry } from '../../audit/auditText';
import { AuditLogView } from '../../audit/AuditLogView';

interface AuditTabProps {
  workspaceId: string;
  sectionId: string;
}

/** The audit log of the section: its settings, statuses, categories, roles, members and issues, newest first. */
export function AuditTab({ workspaceId, sectionId }: AuditTabProps) {
  return (
    <Box sx={[{ flex: 1, minHeight: 0, overflowY: 'auto', pt: 3 }, thinScrollbar]}>
      <AuditLogView
        resetKey={`${workspaceId}/${sectionId}`}
        load={(before) => getSectionAuditLog(workspaceId, sectionId, before)}
        describe={describeSectionEntry}
      />
    </Box>
  );
}
