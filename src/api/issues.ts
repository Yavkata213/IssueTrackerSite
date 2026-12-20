// Issue page and side panel API: read one issue, change it, comment, attach files, create issues.
// Every function is one request to the backend, which checks scope, permission per field and input;
// a refusal arrives as an `ApiError`.

import type { Attachment, IssueComment, IssueDetailData, IssueListItem, IssuePatch } from '../types';
import { checkAttachmentFile } from '../utils/attachments';
import { ApiError } from './errors';
import { fileObjectUrl, isApiPath, rememberFileUrl } from './files';
import { serverRequest, serverRequestOrNull } from './serverSession';
import { issueUrl, sectionUrl, workspaceUrl } from './urls';

/**
 * The backend gives the pictures of the text as API paths, which an `<img>` cannot load (it sends no access
 * token). They are fetched and shown through object URLs instead. A picture that cannot be fetched fails the whole
 * load, so the page offers "try again" instead of quietly dropping the picture from the text.
 */
async function withPictureUrls(detail: IssueDetailData): Promise<IssueDetailData> {
  const attachments = await Promise.all(
    detail.attachments.map(async (attachment) =>
      attachment.isInline && isApiPath(attachment.downloadUrl)
        ? { ...attachment, downloadUrl: await fileObjectUrl(attachment.downloadUrl) }
        : attachment,
    ),
  );
  return { ...detail, attachments };
}

// ---- Read -----------------------------------------------------------

/**
 * GET /workspaces/{workspaceId}/issues/by-key/{issueKey}   (e.g. `IT-142`)
 * Returns `null` when there is no such issue. An old section key still finds the issue.
 */
export async function getIssueDetail(workspaceId: string, issueKey: string): Promise<IssueDetailData | null> {
  const detail = await serverRequestOrNull<IssueDetailData>({
    method: 'get',
    url: `${workspaceUrl(workspaceId)}/issues/by-key/${encodeURIComponent(issueKey)}`,
  });
  return detail && withPictureUrls(detail);
}

// ---- Write ----------------------------------------------------------

/**
 * PATCH /workspaces/{workspaceId}/sections/{sectionId}/issues/{issueId}
 * Writes only the fields that are given. `issue.edit` is needed for title, text, priority,
 * categories, effort and due date; `issue.move` for the status; `issue.assign.others` (or
 * `issue.assign.self` when only the user themself is added or removed) for the assignees.
 * Returns the issue as the page shows it.
 */
export async function updateIssue(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  patch: IssuePatch,
): Promise<IssueDetailData> {
  const detail = await serverRequest<IssueDetailData>({
    method: 'patch',
    url: issueUrl(workspaceId, sectionId, issueId),
    data: patch,
  });
  return withPictureUrls(detail);
}

/**
 * PUT or DELETE /workspaces/{workspaceId}/sections/{sectionId}/issues/{issueId}/completion
 * "Mark as complete" / "Reopen": only the done flag changes, never the status. Needs `issue.move`.
 */
export async function setIssueCompleted(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  completed: boolean,
): Promise<IssueDetailData> {
  const detail = await serverRequest<IssueDetailData>({
    method: completed ? 'put' : 'delete',
    url: `${issueUrl(workspaceId, sectionId, issueId)}/completion`,
  });
  return withPictureUrls(detail);
}

// ---- Comments -------------------------------------------------------

export interface CommentInput {
  body: string;
  /** The comment this one answers. Replies to a reply go under the same comment. */
  parentCommentId: string | null;
}

/** POST /workspaces/{workspaceId}/sections/{sectionId}/issues/{issueId}/comments. Needs `issue.comment`. */
export async function addComment(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  input: CommentInput,
): Promise<IssueComment> {
  return serverRequest<IssueComment>({
    method: 'post',
    url: `${issueUrl(workspaceId, sectionId, issueId)}/comments`,
    data: input,
  });
}

/** PATCH .../issues/{issueId}/comments/{commentId} with `{body}`. Only the author; needs `issue.comment`. */
export async function editComment(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  commentId: string,
  body: string,
): Promise<IssueComment> {
  return serverRequest<IssueComment>({
    method: 'patch',
    url: `${issueUrl(workspaceId, sectionId, issueId)}/comments/${commentId}`,
    data: { body },
  });
}

/**
 * DELETE .../issues/{issueId}/comments/{commentId}. Only the author; any person who sees the section. A comment with
 * replies stays as "Comment deleted"; any other is removed, and so is a deleted parent that loses its last reply.
 */
export async function deleteComment(workspaceId: string, sectionId: string, issueId: string, commentId: string): Promise<void> {
  await serverRequest({
    method: 'delete',
    url: `${issueUrl(workspaceId, sectionId, issueId)}/comments/${commentId}`,
  });
}

// ---- Attachments ----------------------------------------------------

/**
 * POST /workspaces/{workspaceId}/sections/{sectionId}/issues/{issueId}/attachments   (multipart)
 * Needs `issue.edit`. `inline` is for a picture that goes into the text. The server also checks the real
 * content of the file, not only the type the browser reports. A picture is shown from the file the person
 * just chose, so it is not downloaded again right after the upload.
 */
export async function uploadAttachment(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  file: File,
  inline: boolean,
): Promise<Attachment> {
  const problem = checkAttachmentFile(file, inline);
  if (problem) throw new ApiError('VALIDATION', problem, 'file');

  const form = new FormData();
  form.append('file', file);
  form.append('inline', String(inline));
  const created = await serverRequest<Attachment>({
    method: 'post',
    url: `${issueUrl(workspaceId, sectionId, issueId)}/attachments`,
    data: form,
    timeout: 120_000,
  });
  if (!inline) return created;

  const objectUrl = URL.createObjectURL(file);
  rememberFileUrl(created.downloadUrl, objectUrl);
  return { ...created, downloadUrl: objectUrl };
}

/**
 * DELETE /workspaces/{workspaceId}/sections/{sectionId}/issues/{issueId}/attachments/{attachmentId}
 * Needs `issue.edit`. For files shown as cards; pictures in the text go away with the text.
 */
export async function deleteAttachment(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  attachmentId: string,
): Promise<void> {
  return serverRequest({
    method: 'delete',
    url: `${issueUrl(workspaceId, sectionId, issueId)}/attachments/${attachmentId}`,
  });
}

// ---- Create ---------------------------------------------------------

export interface CreateIssueInput {
  /** The status the issue starts in: the column whose + was used. */
  statusId: string;
  title: string;
}

/**
 * POST /workspaces/{workspaceId}/sections/{sectionId}/issues
 * Needs `issue.create`. The issue gets the next number of the section and goes to the top of its column.
 */
export async function createIssue(
  workspaceId: string,
  sectionId: string,
  input: CreateIssueInput,
): Promise<IssueListItem> {
  return serverRequest<IssueListItem>({
    method: 'post',
    url: `${sectionUrl(workspaceId, sectionId)}/issues`,
    data: input,
  });
}

/**
 * DELETE /workspaces/{workspaceId}/sections/{sectionId}/issues/{issueId}   (204)
 * Deletes the issue for good, with its comments, files, history and assignments. Only the workspace owner may do it.
 */
export async function deleteIssue(workspaceId: string, sectionId: string, issueId: string): Promise<void> {
  await serverRequest({ method: 'delete', url: issueUrl(workspaceId, sectionId, issueId) });
}
