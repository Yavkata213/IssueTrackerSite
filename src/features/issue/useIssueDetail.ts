import { useCallback, useEffect, useState } from 'react';
import {
  addComment,
  deleteAttachment,
  deleteComment,
  editComment,
  getErrorMessage,
  getIssueDetail,
  setIssueCompleted,
  updateIssue,
  uploadAttachment,
} from '../../api';
import { useWorkspace } from '../../app/workspaceContext';
import type { Attachment, IssueComment, IssueDetailData, IssuePatch } from '../../types';
import { changesAccess, useGatheredReload, useIssueViewers, useLiveSection, useWorkspaceEvents } from '../live';

/**
 * The comments after one was deleted, by the rule the server applies: a comment with replies stays as a deleted
 * placeholder, any other goes, and a deleted parent goes with its last reply.
 */
function withoutComment(comments: IssueComment[], commentId: string): IssueComment[] {
  const target = comments.find((c) => c.id === commentId);
  if (!target) return comments;
  const hasReplies = comments.some((c) => c.parentCommentId === commentId);
  if (target.parentCommentId === null && hasReplies) {
    return comments.map((c) => (c.id === commentId ? { ...c, body: '', author: null, deletedAt: new Date().toISOString() } : c));
  }
  const rest = comments.filter((c) => c.id !== commentId);
  const parent = rest.find((c) => c.id === target.parentCommentId);
  const parentIsEmpty = parent !== undefined && parent.deletedAt !== null && !rest.some((c) => c.parentCommentId === parent.id);
  return parentIsEmpty ? rest.filter((c) => c.id !== parent.id) : rest;
}

/** What a page shows locally while a change is on its way to the server. */
function applyPatch(data: IssueDetailData, patch: IssuePatch): IssueDetailData {
  const { issue } = data;
  return {
    ...data,
    issue: {
      ...issue,
      ...(patch.title !== undefined && { title: patch.title }),
      ...(patch.description !== undefined && { description: patch.description }),
      ...(patch.statusId !== undefined && { statusId: patch.statusId }),
      ...(patch.priority !== undefined && { priority: patch.priority }),
      ...(patch.effortHours !== undefined && { effortHours: patch.effortHours }),
      ...(patch.dueDate !== undefined && { dueDate: patch.dueDate }),
    },
    categoryIds: patch.categoryIds ?? data.categoryIds,
    assigneeIds: patch.assigneeIds ?? data.assigneeIds,
  };
}

export interface IssueActions {
  /** Saves some fields. The page changes at once; a refused change is rolled back with a message. */
  patch: (patch: IssuePatch) => void;
  toggleComplete: () => void;
  addComment: (body: string, parentCommentId: string | null) => Promise<boolean>;
  /** Changes the text of the person's own comment; resolves to true when it was saved. */
  editComment: (commentId: string, body: string) => Promise<boolean>;
  /** Deletes the person's own comment; resolves to true when it is gone. */
  deleteComment: (commentId: string) => Promise<boolean>;
  upload: (file: File, inline: boolean) => Promise<Attachment>;
  removeAttachment: (attachmentId: string) => void;
}

/**
 * Loads one issue and offers the changes the issue page and the side panel make. Both views use
 * it, so they behave the same. `onChanged` tells the board behind the panel what the server now has.
 */
export function useIssueDetail(
  workspaceId: string,
  issueKey: string,
  onChanged?: (detail: IssueDetailData) => void,
) {
  const [data, setData] = useState<IssueDetailData | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getIssueDetail(workspaceId, issueKey)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(getErrorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, issueKey, attempt]);

  const { currentUser } = useWorkspace();
  const sectionId = data?.issue.sectionId;
  const issueId = data?.issue.id;

  // Other people's changes load the issue again, and so does a change of roles or membership, which may have taken the
  // issue away (then it is gone: not found). The description is kept as it is on this page: it is being typed here,
  // and the copy from the server would overwrite it.
  const reloadFromServer = useGatheredReload(() => {
    getIssueDetail(workspaceId, issueKey)
      .then((fresh) => {
        setData((current) => (current && fresh ? { ...fresh, issue: { ...fresh.issue, description: current.issue.description } } : fresh));
      })
      .catch(() => undefined);
  });
  useLiveSection(workspaceId, sectionId, (event) => {
    if (event.type === 'reconnected') reloadFromServer();
    else if (event.type === 'change' && event.actorId !== currentUser.id && (event.entityType !== 'ISSUE' || event.entityId === issueId)) reloadFromServer();
  });
  useWorkspaceEvents((event) => {
    if (changesAccess(event)) reloadFromServer();
  });
  const viewers = useIssueViewers(workspaceId, sectionId, issueId);

  const retry = useCallback(() => {
    setLoadError(null);
    setAttempt((value) => value + 1);
  }, []);

  /** A write was refused: tell the user and show what the server really has. */
  const failed = useCallback(
    (error: unknown) => {
      setNotice(getErrorMessage(error));
      getIssueDetail(workspaceId, issueKey)
        .then((fresh) => {
          if (fresh) setData(fresh);
        })
        .catch(() => undefined);
    },
    [workspaceId, issueKey],
  );

  /** Takes what only the server knows (history, files, update time) and keeps the local fields. */
  const merge = useCallback(
    (fresh: IssueDetailData) => {
      setData((current) =>
        current
          ? {
              ...current,
              issue: { ...current.issue, updatedAt: fresh.issue.updatedAt, boardPosition: fresh.issue.boardPosition, completedAt: fresh.issue.completedAt, completedBy: fresh.issue.completedBy },
              activity: fresh.activity,
              attachments: fresh.attachments,
            }
          : current,
      );
      onChanged?.(fresh);
    },
    [onChanged],
  );

  const patch = useCallback(
    (change: IssuePatch) => {
      if (!data) return;
      const { issue } = data;
      setData((current) => (current ? applyPatch(current, change) : current));
      updateIssue(workspaceId, issue.sectionId, issue.id, change).then(merge).catch(failed);
    },
    [data, workspaceId, merge, failed],
  );

  const toggleComplete = useCallback(() => {
    if (!data) return;
    const { issue } = data;
    setIssueCompleted(workspaceId, issue.sectionId, issue.id, issue.completedAt === null)
      .then((fresh) => {
        setData(fresh);
        onChanged?.(fresh);
      })
      .catch(failed);
  }, [data, workspaceId, onChanged, failed]);

  const comment = useCallback(
    async (body: string, parentCommentId: string | null): Promise<boolean> => {
      if (!data) return false;
      try {
        const created = await addComment(workspaceId, data.issue.sectionId, data.issue.id, { body, parentCommentId });
        setData((current) => (current ? { ...current, comments: [...current.comments, created] } : current));
        return true;
      } catch (error) {
        setNotice(getErrorMessage(error));
        return false;
      }
    },
    [data, workspaceId],
  );

  const edit = useCallback(
    async (commentId: string, body: string): Promise<boolean> => {
      if (!data) return false;
      try {
        const changed = await editComment(workspaceId, data.issue.sectionId, data.issue.id, commentId, body);
        setData((current) =>
          current ? { ...current, comments: current.comments.map((c) => (c.id === commentId ? changed : c)) } : current,
        );
        return true;
      } catch (error) {
        setNotice(getErrorMessage(error));
        return false;
      }
    },
    [data, workspaceId],
  );

  const remove = useCallback(
    async (commentId: string): Promise<boolean> => {
      if (!data) return false;
      try {
        await deleteComment(workspaceId, data.issue.sectionId, data.issue.id, commentId);
        setData((current) => (current ? { ...current, comments: withoutComment(current.comments, commentId) } : current));
        return true;
      } catch (error) {
        setNotice(getErrorMessage(error));
        return false;
      }
    },
    [data, workspaceId],
  );

  const upload = useCallback(
    async (file: File, inline: boolean): Promise<Attachment> => {
      if (!data) throw new Error('The issue is not loaded.');
      const created = await uploadAttachment(workspaceId, data.issue.sectionId, data.issue.id, file, inline);
      setData((current) => (current ? { ...current, attachments: [...current.attachments, created] } : current));
      return created;
    },
    [data, workspaceId],
  );

  const removeAttachment = useCallback(
    (attachmentId: string) => {
      if (!data) return;
      setData((current) =>
        current ? { ...current, attachments: current.attachments.filter((a) => a.id !== attachmentId) } : current,
      );
      deleteAttachment(workspaceId, data.issue.sectionId, data.issue.id, attachmentId).catch(failed);
    },
    [data, workspaceId, failed],
  );

  const actions: IssueActions = { patch, toggleComplete, addComment: comment, editComment: edit, deleteComment: remove, upload, removeAttachment };
  return { data, loadError, retry, notice, setNotice, actions, viewers };
}
