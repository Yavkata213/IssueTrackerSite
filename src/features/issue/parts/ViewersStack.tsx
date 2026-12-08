import AvatarGroup from '@mui/material/AvatarGroup';
import Box from '@mui/material/Box';
import type { LiveViewer } from '../../../api';
import { UserAvatar } from '../../../components/common';

const SIZE = 28;
const MAX_SLOTS = 4; // with more than 4 people: 3 avatars and a "+N" avatar

interface ViewersStackProps {
  viewers: LiveViewer[];
  /** You are not shown to yourself. */
  currentUserId: string;
}

/** Overlapping avatars of the other people who have this issue open right now. Nothing when you are alone. */
export function ViewersStack({ viewers, currentUserId }: ViewersStackProps) {
  const others = viewers.filter((viewer) => viewer.userId !== currentUserId);
  if (others.length === 0) return null;

  return (
    <Box role="group" aria-label={`Also viewing: ${others.map((viewer) => viewer.displayName).join(', ')}`}>
      <AvatarGroup
        max={MAX_SLOTS}
        spacing={8}
        sx={{
          justifyContent: 'flex-end',
          '& .MuiAvatar-root': {
            width: SIZE,
            height: SIZE,
            fontSize: 11,
            fontWeight: 500,
            border: 2,
            borderStyle: 'solid',
            borderColor: 'background.paper',
            boxSizing: 'content-box',
          },
          '& .MuiAvatarGroup-avatar:last-of-type': { bgcolor: 'grey.600' },
        }}
      >
        {others.map((viewer) => (
          <UserAvatar
            key={viewer.userId}
            user={{ id: viewer.userId, displayName: viewer.displayName, avatarUrl: null }}
            size={SIZE}
            title={`${viewer.displayName} is viewing this issue`}
          />
        ))}
      </AvatarGroup>
    </Box>
  );
}
