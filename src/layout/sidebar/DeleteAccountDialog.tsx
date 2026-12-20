import { deleteAccount } from '../../api';
import { PasswordConfirmDialog } from '../../components/common';

const DELETE_MESSAGE =
  'Your account is deleted for good, and you are signed out. Comments and issues you wrote stay, without your ' +
  'name. If you own a workspace, hand it to another member first.';

/**
 * Deletes the signed-in account after the password is typed again. On success the app signs the person out (the
 * session ends), so this dialog only closes when the deletion is refused and the person cancels.
 */
export function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  return (
    <PasswordConfirmDialog
      title="Delete account"
      message={DELETE_MESSAGE}
      confirmLabel="Delete account"
      onConfirm={deleteAccount}
      onClose={onClose}
    />
  );
}
