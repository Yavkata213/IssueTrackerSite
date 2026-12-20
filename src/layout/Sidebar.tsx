import AssignmentIndIcon from '@mui/icons-material/AssignmentInd';
import FirstPageIcon from '@mui/icons-material/FirstPage';
import HistoryIcon from '@mui/icons-material/History';
import AddIcon from '@mui/icons-material/Add';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import LogoutIcon from '@mui/icons-material/Logout';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import NotificationsIcon from '@mui/icons-material/Notifications';
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import SearchIcon from '@mui/icons-material/Search';
import SettingsIcon from '@mui/icons-material/Settings';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import { paths, routePatterns } from '../app/paths';
import { useAuth } from '../app/authContext';
import { useWorkspace } from '../app/workspaceContext';
import { CountBadge, SectionIcon, UserAvatar, useThemeModeItems } from '../components/common';
import type { SidebarSection } from '../types';
import { hasPermission, PERMISSION } from '../utils/permissions';
import { CollapsibleGroup } from './sidebar/CollapsibleGroup';
import { CreateSectionDialog } from './sidebar/CreateSectionDialog';
import { DeleteAccountDialog } from './sidebar/DeleteAccountDialog';
import { JumpTo } from './sidebar/JumpTo';
import { NavItem } from './sidebar/NavItem';
import { PresetsGroup } from './sidebar/PresetsGroup';
import { WorkspaceSwitcher } from './sidebar/WorkspaceSwitcher';
import { useShell } from './shellContext';

function GroupLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <Box sx={{ height: 24, px: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <Typography
        variant="overline"
        color="text.secondary"
        sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
      >
        {children}
      </Typography>
      {action}
    </Box>
  );
}

function GroupDivider() {
  return <Divider sx={{ my: 1.5 }} />;
}

function SectionNavItem({ section }: { section: SidebarSection }) {
  const { setSectionPinned } = useWorkspace();
  const PinIcon = section.pinned ? PushPinIcon : PushPinOutlinedIcon;
  const issueMatch = useMatch({ path: routePatterns.issue });
  const onIssuePage = issueMatch?.params.issueKey?.split('-')[0]?.toUpperCase() === section.key;

  return (
    <NavItem
      to={paths.section(section.key)}
      forceSelected={onIssuePage}
      label={section.name}
      icon={<SectionIcon name={section.icon} />}
      trailing={
        <IconButton
          className="pin-action"
          size="small"
          aria-label={section.pinned ? `Unpin ${section.name}` : `Pin ${section.name}`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setSectionPinned(section.id, !section.pinned);
          }}
          sx={{ visibility: 'hidden', p: 0.5, mr: -0.5 }}
        >
          <PinIcon sx={{ fontSize: 16 }} />
        </IconButton>
      }
    />
  );
}

export function Sidebar() {
  const { currentUser, workspace, sections, unreadCount, reloadSections } = useWorkspace();
  const navigate = useNavigate();
  const [creatingSection, setCreatingSection] = useState(false);
  const { toggleSidebar } = useShell();
  const [filter, setFilter] = useState('');
  const [userMenu, setUserMenu] = useState<HTMLElement | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const { signOut } = useAuth();
  const themeItems = useThemeModeItems(() => setUserMenu(null));
  // `end: false` keeps the section active on its sub-pages (settings) too.
  const sectionMatch = useMatch({ path: routePatterns.section, end: false });
  // The full page of an issue (IT-142) keeps its section selected in the sidebar.
  const issueMatch = useMatch({ path: routePatterns.issue });
  // Hidden without the permission; the backend refuses the requests anyway.
  const canOpenWorkspaceSettings = hasPermission(workspace.permissions, PERMISSION.workspaceSettingsEdit);
  const canOpenAuditLog = hasPermission(workspace.permissions, PERMISSION.workspaceSectionsAudit);
  const canCreateSection = hasPermission(workspace.permissions, PERMISSION.workspaceSectionsCreate);

  const query = filter.trim().toLowerCase();
  const visible = sections.filter((s) => s.name.toLowerCase().includes(query));
  const pinned = visible.filter((s) => s.pinned);
  const others = visible.filter((s) => !s.pinned);

  const activeSectionKey = (sectionMatch?.params.key ?? issueMatch?.params.issueKey?.split('-')[0])?.toUpperCase();
  const activeSection = sections.find((s) => s.key === activeSectionKey);
  const userSubtitle = activeSection ? `${activeSection.name} · ${activeSection.roleName}` : workspace.roleName;

  return (
    <Box
      component="nav"
      aria-label="Sidebar"
      sx={{
        width: 280,
        flexShrink: 0,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
        borderRight: 1,
        borderColor: 'divider',
      }}
    >
      <Box sx={{ p: 2, pb: 0, flexShrink: 0 }}>
        <WorkspaceSwitcher />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: '20px' }}>
          <JumpTo />
          <IconButton aria-label="Collapse sidebar" onClick={toggleSidebar} sx={{ width: 32, height: 32 }}>
            <FirstPageIcon />
          </IconButton>
        </Box>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 1, pt: '15px', pb: 1 }}>
        <GroupLabel>For you</GroupLabel>
        <Box sx={{ mt: '4px' }}>
          <NavItem
            to={paths.inbox}
            label="Inbox"
            icon={<NotificationsIcon />}
            trailing={unreadCount > 0 ? <CountBadge count={unreadCount} /> : undefined}
          />
          <NavItem to={paths.assigned} label="Assigned to me" icon={<AssignmentIndIcon />} />
        </Box>

        <GroupDivider />
        <PresetsGroup />

        {pinned.length > 0 && (
          <>
            <GroupDivider />
            <GroupLabel>
              Pinned
              <PushPinIcon sx={{ fontSize: 12, color: 'text.secondary' }} />
            </GroupLabel>
            <Box sx={{ mt: '4px' }}>
              {pinned.map((section) => (
                <SectionNavItem key={section.id} section={section} />
              ))}
            </Box>
          </>
        )}

        <GroupDivider />
        <Box>
          <CollapsibleGroup
            storageKey="sections"
            title="Sections"
            action={
              canCreateSection && (
                <IconButton size="small" aria-label="Add section" sx={{ mr: 0.5 }} onClick={() => setCreatingSection(true)}>
                  <AddIcon />
                </IconButton>
              )
            }
          >
            <TextField
              fullWidth
              size="small"
              placeholder="Filter sections"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              slotProps={{
                htmlInput: { 'aria-label': 'Filter sections' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ fontSize: 20, color: 'action.active' }} />
                    </InputAdornment>
                  ),
                },
              }}
              sx={{
                mx: 1,
                width: 'calc(100% - 16px)',
                '& .MuiOutlinedInput-root': { height: 32, fontSize: 13 },
                '& input': { py: 0 },
              }}
            />
            <Box sx={{ mt: 1 }}>
              {others.map((section) => (
                <SectionNavItem key={section.id} section={section} />
              ))}
            </Box>
          </CollapsibleGroup>
        </Box>
      </Box>

      {(canOpenAuditLog || canOpenWorkspaceSettings) && (
        <Box sx={{ flexShrink: 0, px: 1, pt: '10px', pb: '10px', borderTop: 1, borderColor: 'divider' }}>
          <GroupLabel>Admin</GroupLabel>
          <Box sx={{ mt: '4px' }}>
            {canOpenAuditLog && <NavItem to={paths.auditLog} label="Audit log" icon={<HistoryIcon />} />}
            {canOpenWorkspaceSettings && (
              <NavItem to={paths.workspaceSettings} label="Workspace settings" icon={<SettingsIcon />} />
            )}
          </Box>
        </Box>
      )}

      <Box
        sx={{
          flexShrink: 0,
          height: 65,
          px: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          borderTop: 1,
          borderColor: 'divider',
        }}
      >
        <UserAvatar user={currentUser} size={40} sx={{ fontSize: 16 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
            {currentUser.displayName}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {userSubtitle}
          </Typography>
        </Box>
        <IconButton aria-label="User menu" aria-haspopup="menu" size="small" onClick={(event) => setUserMenu(event.currentTarget)}>
          <MoreVertIcon />
        </IconButton>
        <Menu anchorEl={userMenu} open={userMenu !== null} onClose={() => setUserMenu(null)} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
          <MenuItem disabled sx={{ opacity: '1 !important' }}>
            <Typography variant="caption" color="text.secondary">
              {currentUser.email}
            </Typography>
          </MenuItem>
          <Divider />
          {themeItems}
          <Divider />
          <MenuItem
            onClick={() => {
              setUserMenu(null);
              void signOut();
            }}
          >
            <LogoutIcon fontSize="small" sx={{ mr: 1.5 }} />
            Sign out
          </MenuItem>
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              setUserMenu(null);
              setDeletingAccount(true);
            }}
          >
            <DeleteForeverIcon fontSize="small" sx={{ mr: 1.5 }} />
            Delete account
          </MenuItem>
        </Menu>
      </Box>
      {deletingAccount && <DeleteAccountDialog onClose={() => setDeletingAccount(false)} />}
      {creatingSection && (
        <CreateSectionDialog
          open
          workspaceId={workspace.id}
          onClose={() => setCreatingSection(false)}
          onCreated={(section) => {
            setCreatingSection(false);
            reloadSections();
            navigate(paths.section(section.key));
          }}
        />
      )}
    </Box>
  );
}
