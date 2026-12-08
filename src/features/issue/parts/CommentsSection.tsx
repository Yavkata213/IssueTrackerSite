import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import { useId, useState } from 'react';
import { ConfirmDialog, UserAvatar } from '../../../components/common';
import type { IssueComment, User } from '../../../types';
import { formatTimeAgo } from '../../../utils/dates';
import { LIMITS } from '../../../utils/limits';

interface ComposerProps {
  user: User;
  placeholder: string;
  submitLabel: string;
  autoFocus?: boolean;
  /** The text the box starts with (an edit). */
  initialText?: string;
  /** Resolves to true when the comment was saved: the box is then emptied. */
  onSubmit: (body: string) => Promise<boolean>;
  onCancel?: () => void;
}

/** Avatar and a box to write in, with the submit button at its bottom right corner. */
function Composer({ user, placeholder, submitLabel, autoFocus = false, initialText = '', onSubmit, onCancel }: ComposerProps) {
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const fieldId = useId();
  const empty = text.trim() === '';

  const submit = () => {
    if (empty || busy) return;
    setBusy(true);
    onSubmit(text.trim())
      .then((saved) => {
        if (saved) setText(initialText);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Box sx={{ display: 'flex', gap: 2 }}>
      <UserAvatar user={user} size={32} sx={{ mt: '2px' }} />
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 112, p: 2, display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1 }}>
        <InputBase
          id={fieldId}
          multiline
          fullWidth
          autoFocus={autoFocus}
          placeholder={placeholder}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit();
          }}
          inputProps={{ 'aria-label': placeholder, maxLength: LIMITS.commentBody }}
          sx={{ flex: 1, alignItems: 'flex-start', fontSize: 14 }}
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 1 }}>
          {onCancel && (
            <Button onClick={onCancel} disabled={busy} sx={{ fontWeight: 500 }}>
              Cancel
            </Button>
          )}
          <Button variant="contained" disabled={empty || busy} onClick={submit} sx={{ height: 40, px: '25px', fontWeight: 500 }}>
            {submitLabel}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

interface CommentRowProps {
  comment: IssueComment;
  canReply: boolean;
  /** The comment is the person's own and not deleted: they may edit it (needs `issue.comment`) and delete it. */
  isOwn: boolean;
  canEdit: boolean;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
  textSize: number;
}

const linkSx = { color: 'primary.main', fontSize: 12, fontWeight: 500 };

function CommentRow({ comment, canReply, isOwn, canEdit, onReply, onEdit, onDelete, textSize }: CommentRowProps) {
  const isDeleted = comment.deletedAt !== null;
  const author = comment.author ?? { id: 'deleted', displayName: 'Deleted user', avatarUrl: null };
  return (
    <Box sx={{ display: 'flex', gap: 2 }}>
      <UserAvatar user={author} size={32} sx={{ mt: '2px', opacity: isDeleted ? 0.5 : 1 }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {isDeleted ? (
          <Typography sx={{ fontSize: textSize, lineHeight: `${textSize + 8}px`, fontStyle: 'italic', color: 'text.secondary' }}>
            Comment deleted
          </Typography>
        ) : (
          <>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
              <Typography variant="body2">
                {author.displayName} · {formatTimeAgo(comment.createdAt)}
                {comment.editedAt !== null && ' · edited'}
              </Typography>
              {canReply && (
                <ButtonBase onClick={onReply} sx={linkSx}>
                  Reply
                </ButtonBase>
              )}
              {isOwn && canEdit && (
                <ButtonBase onClick={onEdit} sx={linkSx}>
                  Edit
                </ButtonBase>
              )}
              {isOwn && (
                <ButtonBase onClick={onDelete} sx={linkSx}>
                  Delete
                </ButtonBase>
              )}
            </Box>
            {/* Plain text only: rendered as a React child, never as markup. */}
            <Typography sx={{ mt: '2px', fontSize: textSize, lineHeight: `${textSize + 8}px`, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {comment.body}
            </Typography>
          </>
        )}
      </Box>
    </Box>
  );
}

interface CommentsSectionProps {
  comments: IssueComment[];
  currentUser: User;
  /** Needs `issue.comment`. */
  canComment: boolean;
  onAdd: (body: string, parentCommentId: string | null) => Promise<boolean>;
  onEdit: (commentId: string, body: string) => Promise<boolean>;
  onDelete: (commentId: string) => Promise<boolean>;
  /** Text size: 16 on the page, 14 in the panel. */
  textSize: number;
}

/** "Comments (n)": comments with their replies, and a box for a new one. */
export function CommentsSection({ comments, currentUser, canComment, onAdd, onEdit, onDelete, textSize }: CommentsSectionProps) {
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<IssueComment | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const topLevel = comments.filter((c) => c.parentCommentId === null);
  const shown = comments.filter((c) => c.deletedAt === null).length;

  const renderComment = (comment: IssueComment, replyTarget: string) => {
    if (editing === comment.id) {
      return (
        <Composer
          user={currentUser}
          placeholder="Edit your comment…"
          submitLabel="Save"
          autoFocus
          initialText={comment.body}
          onSubmit={async (body) => {
            const saved = await onEdit(comment.id, body);
            if (saved) setEditing(null);
            return saved;
          }}
          onCancel={() => setEditing(null)}
        />
      );
    }
    return (
      <CommentRow
        comment={comment}
        canReply={canComment}
        isOwn={comment.author?.id === currentUser.id}
        canEdit={canComment}
        onReply={() => setReplyTo(replyTarget)}
        onEdit={() => setEditing(comment.id)}
        onDelete={() => setDeleting(comment)}
        textSize={textSize}
      />
    );
  };

  return (
    <Box component="section" aria-label="Comments">
      <Typography variant="h2" component="h2" sx={{ fontSize: textSize === 16 ? 24 : 20, lineHeight: '32px', fontWeight: 400 }}>
        Comments ({shown})
      </Typography>
      <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
        {topLevel.map((comment) => (
          <Box key={comment.id} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {renderComment(comment, comment.id)}
            {comments
              .filter((reply) => reply.parentCommentId === comment.id)
              .map((reply) => (
                <Box key={reply.id} sx={{ pl: 6 }}>
                  {renderComment(reply, comment.id)}
                </Box>
              ))}
            {replyTo === comment.id && (
              <Box sx={{ pl: 6 }}>
                <Composer
                  user={currentUser}
                  placeholder="Write a reply…"
                  submitLabel="Reply"
                  autoFocus
                  onSubmit={async (body) => {
                    const saved = await onAdd(body, comment.id);
                    if (saved) setReplyTo(null);
                    return saved;
                  }}
                  onCancel={() => setReplyTo(null)}
                />
              </Box>
            )}
          </Box>
        ))}
        {canComment && (
          <Composer user={currentUser} placeholder="Write a comment…" submitLabel="Comment" onSubmit={(body) => onAdd(body, null)} />
        )}
      </Box>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this comment?"
        message="This cannot be undone."
        confirmLabel="Delete"
        destructive
        busy={deleteBusy}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          setDeleteBusy(true);
          onDelete(deleting.id).finally(() => {
            setDeleteBusy(false);
            setDeleting(null);
          });
        }}
      />
    </Box>
  );
}
