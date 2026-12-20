import Box from '@mui/material/Box';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { getErrorMessage, getNotificationSettings, saveNotificationSettings } from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { BackButton, useNotice, LoadError, useLoad } from '../../components/common';
import { PageLayout } from '../../layout/PageLayout';
import { thinScrollbar } from '../../theme';
import type { NotificationSetting, NotificationType } from '../../types';
import { DUE_SETTING_TEXTS, SETTING_TEXTS } from './notificationText';

const COLUMNS = 'minmax(0, 1fr) 96px 96px';

type Channel = 'inApp' | 'email';

/** What a type does until the person chooses: the inbox is on, email is off. */
const DEFAULTS: Record<Channel, boolean> = { inApp: true, email: false };

/** The days of the custom reminder until the person chooses another number (the server uses the same default). */
const DEFAULT_CUSTOM_DAYS = 3;
const MAX_CUSTOM_DAYS = 365;

/** Route entry. Starts over when the workspace changes. */
export function InboxSettingsPage() {
  const { workspace } = useWorkspace();
  return <InboxSettingsContent key={workspace.id} />;
}

/** What the person is notified about in this workspace, in the inbox and by email. A switch saves at once. */
function InboxSettingsContent() {
  const { workspace } = useWorkspace();
  const { data, error, reload, setData } = useLoad(() => getNotificationSettings(workspace.id), [workspace.id]);
  const { setNotice, toast } = useNotice();
  const breadcrumbs = [{ label: workspace.name }, { label: 'Inbox' }, { label: 'Settings' }];

  const change = (type: NotificationType, channel: Channel, enabled: boolean) => {
    const apply = (value: boolean) =>
      setData((prev) => prev?.map((setting) => (setting.type === type ? { ...setting, [channel]: value } : setting)));
    apply(enabled);
    saveNotificationSettings(workspace.id, [{ type, [channel]: enabled }]).catch((failure: unknown) => {
      apply(!enabled);
      setNotice(getErrorMessage(failure));
    });
  };

  const valueOf = (settings: NotificationSetting[], type: NotificationType, channel: Channel) =>
    settings.find((setting) => setting.type === type)?.[channel] ?? DEFAULTS[channel];

  const customDaysOf = (settings: NotificationSetting[]) =>
    settings.find((setting) => setting.type === 'DUE_IN_CUSTOM')?.days ?? DEFAULT_CUSTOM_DAYS;

  const changeDays = (days: number) => {
    const previous = data ? customDaysOf(data) : DEFAULT_CUSTOM_DAYS;
    const apply = (value: number) =>
      setData((prev) => prev?.map((setting) => (setting.type === 'DUE_IN_CUSTOM' ? { ...setting, days: value } : setting)));
    apply(days);
    saveNotificationSettings(workspace.id, [{ type: 'DUE_IN_CUSTOM', days }]).catch((failure: unknown) => {
      apply(previous);
      setNotice(getErrorMessage(failure));
    });
  };

  const renderRow = (settings: NotificationSetting[], entry: { type: NotificationType; title: string; description: string }) => (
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
        {entry.type === 'DUE_IN_CUSTOM' && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
            <TextField
              key={customDaysOf(settings)}
              type="number"
              size="small"
              defaultValue={customDaysOf(settings)}
              onKeyDown={(event) => {
                // Enter saves like leaving the field does.
                if (event.key === 'Enter' && event.target instanceof HTMLElement) event.target.blur();
              }}
              onBlur={(event) => {
                const days = Number(event.target.value);
                if (Number.isInteger(days) && days >= 1 && days <= MAX_CUSTOM_DAYS) {
                  if (days !== customDaysOf(settings)) changeDays(days);
                } else {
                  event.target.value = String(customDaysOf(settings));
                }
              }}
              slotProps={{ htmlInput: { min: 1, max: MAX_CUSTOM_DAYS, 'aria-label': 'Days before the due date' } }}
              sx={{ width: 88 }}
            />
            <Typography variant="caption" color="text.secondary">
              days before the due date
            </Typography>
          </Box>
        )}
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <Switch
          checked={valueOf(settings, entry.type, 'inApp')}
          onChange={(event) => change(entry.type, 'inApp', event.target.checked)}
          slotProps={{ input: { 'aria-label': `${entry.title}: in app` } }}
        />
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <Switch
          checked={valueOf(settings, entry.type, 'email')}
          onChange={(event) => change(entry.type, 'email', event.target.checked)}
          slotProps={{ input: { 'aria-label': `${entry.title}: email` } }}
        />
      </Box>
    </Box>
  );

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
          Choose what reaches your inbox and your email in {workspace.name}. Emails only name the issue and what happened.
        </Typography>
      </Box>

      {error ? (
        <LoadError message={error} onRetry={reload} />
      ) : (
        data && (
          // The page area does not scroll by itself: the list scrolls here, so every row can be reached.
          <Box sx={[{ mt: 3, mb: '34px', flex: 1, minHeight: 0, overflowY: 'auto' }, thinScrollbar]}>
            <Box
              sx={{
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
              {SETTING_TEXTS.map((entry) => renderRow(data, entry))}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: COLUMNS,
                  alignItems: 'center',
                  px: 3,
                  height: 48,
                  bgcolor: 'surface.groupHeader',
                  borderTop: 1,
                  borderBottom: 1,
                  borderColor: 'divider',
                }}
              >
                <Typography sx={{ fontSize: 15, fontWeight: 700, color: 'primary.main' }}>Remind me about due dates</Typography>
                <span />
                <span />
              </Box>
              {DUE_SETTING_TEXTS.map((entry) => renderRow(data, entry))}
            </Box>
          </Box>
        )
      )}
      {toast}
    </PageLayout>
  );
}
