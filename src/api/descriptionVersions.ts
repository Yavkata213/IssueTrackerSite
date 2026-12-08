// The version history of an issue description (real backend only; the demo accounts have no live text).
//
// GET  /workspaces/{id}/sections/{sectionId}/issues/{issueId}/description-versions?before=&limit=  (section view)
// GET  .../description-versions/{versionId}                                                          (section view)
// POST .../description-versions/{versionId}/restore                                                  (issue.edit)

import type { DescriptionVersionDetail, DescriptionVersionPage } from '../types';
import { serverRequest } from './serverSession';

function versionsUrl(workspaceId: string, sectionId: string, issueId: string): string {
  return `/workspaces/${workspaceId}/sections/${sectionId}/issues/${issueId}/description-versions`;
}

export function listDescriptionVersions(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  before?: string | null,
): Promise<DescriptionVersionPage> {
  return serverRequest<DescriptionVersionPage>({
    method: 'get',
    url: versionsUrl(workspaceId, sectionId, issueId),
    params: before ? { before } : undefined,
  });
}

export function getDescriptionVersion(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  versionId: string,
): Promise<DescriptionVersionDetail> {
  return serverRequest<DescriptionVersionDetail>({ method: 'get', url: `${versionsUrl(workspaceId, sectionId, issueId)}/${versionId}` });
}

/** Makes the version the description again. Everyone who has the text open gets it from the server. */
export function restoreDescriptionVersion(workspaceId: string, sectionId: string, issueId: string, versionId: string): Promise<void> {
  return serverRequest({ method: 'post', url: `${versionsUrl(workspaceId, sectionId, issueId)}/${versionId}/restore` });
}
