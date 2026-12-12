// The paths of the backend, built in one place so every API file spells them the same way.

export function workspaceUrl(workspaceId: string): string {
  return `/workspaces/${workspaceId}`;
}

export function sectionUrl(workspaceId: string, sectionId: string): string {
  return `${workspaceUrl(workspaceId)}/sections/${sectionId}`;
}

export function issueUrl(workspaceId: string, sectionId: string, issueId: string): string {
  return `${sectionUrl(workspaceId, sectionId)}/issues/${issueId}`;
}
