// Presets (saved filters) and the workspace-wide issue list behind them: the issues of several sections are
// only combined by the backend.

import type { IssueSearchResult, Preset, PresetFilters, PresetGroupBy, User, WorkspaceIssues } from '../types';
import { serverRequest } from './serverSession';
import { workspaceUrl } from './urls';

export interface PresetInput {
  name: string;
  filters: PresetFilters;
  groupBy: PresetGroupBy | null;
}

export const EMPTY_PRESET_FILTERS: PresetFilters = {
  sectionIds: [],
  assigneeIds: [],
  priorities: [],
  search: '',
  overdueOnly: false,
  includeDone: false,
  doneWithinDays: 30,
};

type PresetsListener = () => void;
const presetsListeners = new Set<PresetsListener>();

/** Tells whoever shows the list of presets (the sidebar) that a preset was created, changed or deleted. */
export function onPresetsChanged(listener: PresetsListener): () => void {
  presetsListeners.add(listener);
  return () => presetsListeners.delete(listener);
}

function announceChange<T>(result: T): T {
  presetsListeners.forEach((listener) => listener());
  return result;
}

const presetsUrl = (workspaceId: string) => `${workspaceUrl(workspaceId)}/presets`;

/** How many issues one slice of the workspace-wide list holds. */
const SLICE_SIZE = 500;

/**
 * GET /workspaces/{workspaceId}/issues?sectionIds&assigneeIds&priorities&search&overdueOnly&includeDone&doneWithinDays&after&limit
 * One slice of the issues of every section the user sees that the filters allow, oldest first. `after` is the
 * `nextAfter` of the previous slice; only the first slice (no `after`) carries the sections, statuses and categories.
 */
export async function listWorkspaceIssues(
  workspaceId: string,
  filters: PresetFilters,
  after?: string,
): Promise<WorkspaceIssues> {
  const query = new URLSearchParams();
  filters.sectionIds.forEach((id) => query.append('sectionIds', id));
  filters.assigneeIds.forEach((id) => query.append('assigneeIds', id));
  filters.priorities.forEach((priority) => query.append('priorities', priority));
  if (filters.search.trim()) query.set('search', filters.search.trim());
  if (filters.overdueOnly) query.set('overdueOnly', 'true');
  if (filters.includeDone) query.set('includeDone', 'true');
  if (filters.includeDone && filters.doneWithinDays) query.set('doneWithinDays', String(filters.doneWithinDays));
  if (after) query.set('after', after);
  query.set('limit', String(SLICE_SIZE));
  return serverRequest<WorkspaceIssues>({ method: 'get', url: `${workspaceUrl(workspaceId)}/issues?${query.toString()}` });
}

/**
 * GET /workspaces/{workspaceId}/issues/assignees
 * The people assigned to issues in the sections the user sees: the choices of the assignee filter (no permission to
 * view members needed, because only people the cards already show are listed).
 */
export async function listIssueAssignees(workspaceId: string): Promise<User[]> {
  return serverRequest<User[]>({ method: 'get', url: `${workspaceUrl(workspaceId)}/issues/assignees` });
}

/** GET /workspaces/{workspaceId}/presets: the user's own presets, the latest change first. */
export async function listPresets(workspaceId: string): Promise<Preset[]> {
  return serverRequest<Preset[]>({ method: 'get', url: presetsUrl(workspaceId) });
}

/** POST /workspaces/{workspaceId}/presets */
export async function createPreset(workspaceId: string, input: PresetInput): Promise<Preset> {
  return serverRequest<Preset>({ method: 'post', url: presetsUrl(workspaceId), data: input }).then(announceChange);
}

/** PUT /workspaces/{workspaceId}/presets/{presetId}: owner only; replaces name, filters and grouping. */
export async function updatePreset(workspaceId: string, presetId: string, input: PresetInput): Promise<Preset> {
  return serverRequest<Preset>({ method: 'put', url: `${presetsUrl(workspaceId)}/${presetId}`, data: input }).then(announceChange);
}

/** DELETE /workspaces/{workspaceId}/presets/{presetId}: owner only. */
export async function deletePreset(workspaceId: string, presetId: string): Promise<void> {
  return serverRequest({ method: 'delete', url: `${presetsUrl(workspaceId)}/${presetId}` }).then(announceChange);
}

/** POST /workspaces/{workspaceId}/presets/{presetId}/duplicate: a copy with its own share link. */
export async function duplicatePreset(workspaceId: string, presetId: string): Promise<Preset> {
  return serverRequest<Preset>({ method: 'post', url: `${presetsUrl(workspaceId)}/${presetId}/duplicate` }).then(announceChange);
}

/** GET /workspaces/{workspaceId}/presets/shared/{token}: opens a preset someone shared. */
export async function getSharedPreset(workspaceId: string, shareToken: string): Promise<Preset> {
  return serverRequest<Preset>({ method: 'get', url: `${presetsUrl(workspaceId)}/shared/${encodeURIComponent(shareToken)}` });
}

/** POST /workspaces/{workspaceId}/presets/shared/{token}/save: keeps a shared preset as the user's own. */
export async function saveSharedPreset(workspaceId: string, shareToken: string): Promise<Preset> {
  return serverRequest<Preset>({
    method: 'post',
    url: `${presetsUrl(workspaceId)}/shared/${encodeURIComponent(shareToken)}/save`,
  }).then(announceChange);
}

/**
 * GET /workspaces/{workspaceId}/issues/search?query=&limit=
 * Issues in the sections the user sees whose title contains the text or whose id equals it (`SUP-5`).
 */
export async function searchIssues(workspaceId: string, query: string, limit = 8): Promise<IssueSearchResult[]> {
  const text = new URLSearchParams({ query, limit: String(limit) }).toString();
  return serverRequest<IssueSearchResult[]>({ method: 'get', url: `${workspaceUrl(workspaceId)}/issues/search?${text}` });
}
