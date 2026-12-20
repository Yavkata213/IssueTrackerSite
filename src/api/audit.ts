// The audit logs: what changed in a workspace or a section, and who did it. Read only.

import type { AuditEntry, AuditPage, SectionAuditEntry } from '../types';
import { serverRequest } from './serverSession';
import { sectionUrl, workspaceUrl } from './urls';

function pageQuery(before: number | undefined): string {
  return before === undefined ? '' : `?before=${before}`;
}

/** GET /workspaces/{workspaceId}/audit-log?before&limit: newest first. Needs `workspace.sections.audit.view`. */
export async function getWorkspaceAuditLog(workspaceId: string, before?: number): Promise<AuditPage<AuditEntry>> {
  return serverRequest<AuditPage<AuditEntry>>({
    method: 'get',
    url: `${workspaceUrl(workspaceId)}/audit-log${pageQuery(before)}`,
  });
}

/**
 * GET /workspaces/{workspaceId}/sections/{sectionId}/audit-log?before&limit: newest first. Needs `section.audit.view`
 * in the section, which `workspace.sections.audit.view` gives in every section.
 */
export async function getSectionAuditLog(
  workspaceId: string,
  sectionId: string,
  before?: number,
): Promise<AuditPage<SectionAuditEntry>> {
  return serverRequest<AuditPage<SectionAuditEntry>>({
    method: 'get',
    url: `${sectionUrl(workspaceId, sectionId)}/audit-log${pageQuery(before)}`,
  });
}
