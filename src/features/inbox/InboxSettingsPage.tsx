import Box from '@mui/material/Box';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { getErrorMessage, getNotificationSettings, saveNotificationSettings } from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { BackButton, useNotice, LoadError, useLoad } from '../../components/common';
import { PageLayout } from '../../layout/PageLayout';
import type { NotificationSetting, NotificationType } from '../../types';
import { SETTING_TEXTS } from './notificationText';

const COLUMNS = 'minmax(0, 1fr) 96px 96px';

/** Route entry. Starts over when the workspace changes. */
export function InboxSettingsPage() {
  const { workspace } = useWorkspace();
  return <InboxSettingsContent key={workspace.id} />;
}

/** What the person is notified about in this workspace. A switch saves at once. Email comes later. */
function InboxSettingsContent() {
  const { workspace } = useWorkspace();
  const { data, error, reload, setData } = useLoad(() => getNotificationSettings(workspace.id), [workspace.id]);
  const { setNotice, toast } = useNotice();
  const breadcrumbs = [{ label: workspace.name }, { label: 'Inbox' }, { label: 'Settings' }];

  const change = (type: NotificationType, inApp: boolean) => {
    const apply = (value: boolean) =>
      setData((prev) => prev?.map((setting) => (setting.type === type ? { ...setting, inApp: value } : setting)));
    apply(inApp);
    saveNotificationSettings(workspace.id, [{ type, inApp }]).catch((failure: unknown) => {
      apply(!inApp);
      setNotice(getErrorMessage(failure));
    });
  };

  const valueOf = (settings: NotificationSetting[], type: NotificationType) =>
    settings.find((setting) => setting.type === type)?.inApp ?? true;

  return (
    <PageLayout breadcrumbs={breadcrumbs}>
      <Box sx={{ pt: '34px', flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Typography variant="h1" component="h1">
            Inbox settings
          </Typography>
          <BackButton to={paths.inbox} label="Back to inbox" />
        </Box>
        <Typography variant="body2" color="text.secondary">
          Choose what reaches your inbox in {workspace.name}.
        </Typography>
      </Box>

      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : (
        data && (
          <Box
            sx={{
              mt: 3,
              maxWidth: 820,
              bgcolor: 'background.paper',
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: COLUMNS,
                alignItems: 'center',
                px: 3,
                height: 48,
                bgcolor: 'surface.groupHeader',
                borderBottom: 1,
                borderColor: 'divider',
              }}
            >
              <Typography sx={{ fontSize: 15, fontWeight: 700, color: 'primary.main' }}>Notify me when</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, textAlign: 'center' }}>
                In app
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, textAlign: 'center' }}>
                Email
              </Typography>
            </Box>
            {SETTING_TEXTS.map((entry) => (
              <Box
                key={entry.type}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: COLUMNS,
                  alignItems: 'center',
                  px: 3,
                  minHeight: 64,
                  borderBottom: 1,
                  borderColor: 'divider',
                  '&:last-of-type': { borderBottom: 0 },
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: 14, lineHeight: '20px' }}>{entry.title}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {entry.description}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                  <Switch
                    checked={valueOf(data, entry.type)}
                    onChange={(event) => change(entry.type, event.target.checked)}
                    slotProps={{ input: { 'aria-label': `${entry.title}: in app` } }}
                  />
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                  <Switch disabled checked={false} slotProps={{ input: { 'aria-label': `${entry.title}: email (coming soon)` } }} />
                </Box>
              </Box>
            ))}
          </Box>
        )
      )}
      {toast}
    </PageLayout>
  );
}
