import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { getSectionSettings } from '../../api';
import { changesAccess, useGatheredReload, useWorkspaceEvents } from '../live';
import { paths } from '../../app/paths';
import type { SettingsTab } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { BackButton, useNotice, LoadError } from '../../components/common';
import { SettingsTabSelect, useSettingsData } from '../../components/settings';
import { PageLayout } from '../../layout/PageLayout';
import { thinScrollbar } from '../../theme';
import type { Section } from '../../types';
import { hasPermission, PERMISSION } from '../../utils/permissions';
import { isValidSectionKey } from '../../utils/sectionKey';
import { AuditTab } from './audit/AuditTab';
import { CategoryTab } from './category/CategoryTab';
import { GeneralTab } from './general/GeneralTab';
import { MembersRolesTab } from './members/MembersRolesTab';
import { AUDIT_DESCRIPTION, SETTINGS_TABS } from './tabs';

function parseTab(value: string | null): SettingsTab {
  return value === 'members' || value === 'category' || value === 'audit' ? value : 'general';
}

/** Route entry. Remounts the content when the section or workspace changes. */
export function SectionSettingsPage() {
  const { key = '' } = useParams();
  const { workspace } = useWorkspace();
  return <SectionSettingsContent key={`${workspace.id}:${key}`} sectionKey={key} />;
}

function MessagePage({ crumbs, title, text }: { crumbs: string[]; title: string; text: string }) {
  return (
    <PageLayout breadcrumbs={crumbs.map((label) => ({ label }))}>
      <Typography variant="h1" sx={{ pt: '34px' }}>
        {title}
      </Typography>
      <Typography color="text.secondary">{text}</Typography>
    </PageLayout>
  );
}

function SectionSettingsContent({ sectionKey }: { sectionKey: string }) {
  const { workspace, reloadSections } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = parseTab(searchParams.get('tab'));
  const keyIsValid = isValidSectionKey(sectionKey);

  const { data, forbidden, loadError, retry, refresh, patch: patchData } = useSettingsData(
    `${workspace.id}/${sectionKey}`,
    () => getSectionSettings(workspace.id, sectionKey),
    keyIsValid,
  );
  const { setNotice, toast } = useNotice();

  // Other people change the section, its roles or who may do what: load the settings again without a word. A lost
  // permission locks the forms (they follow `permissions`), a lost right to the page shows "No access".
  const reloadSettings = useGatheredReload(refresh);
  useWorkspaceEvents((event) => {
    if (changesAccess(event)) reloadSettings();
  });

  const handleSectionSaved = (section: Section) => {
    patchData((current) => ({ ...current, section }));
    // The sidebar shows name, key and icon. A changed key also changes the URL: the redirect
    // below takes the page to the new address.
    reloadSections();
  };

  if (!keyIsValid || data === null) {
    return (
      <MessagePage
        crumbs={[workspace.name, 'Section not found']}
        title="Section not found"
        text={`There is no section with the key “${sectionKey}” in this workspace.`}
      />
    );
  }
  if (forbidden) {
    return (
      <MessagePage
        crumbs={[workspace.name, 'Settings']}
        title="No access"
        text="You do not have permission to change the settings of this section."
      />
    );
  }
  if (loadError) {
    return (
      <PageLayout breadcrumbs={[{ label: workspace.name }]}>
        <LoadError message={loadError} onRetry={retry} />
      </PageLayout>
    );
  }
  if (data === undefined) {
    return <PageLayout breadcrumbs={[{ label: workspace.name }]}>{null}</PageLayout>;
  }
  const { section, permissions } = data;
  // The audit log is a separate view, for people who may read it. A copied address without that right shows the
  // settings instead.
  const canViewAudit = hasPermission(permissions, PERMISSION.sectionAuditView);
  const showAudit = requestedTab === 'audit' && canViewAudit;
  const tab = requestedTab === 'audit' ? 'general' : requestedTab;

  // Opened with an old key (or after a key change): go to the current address.
  if (data.section.key !== sectionKey.toUpperCase()) {
    return <Navigate to={paths.sectionSettings(data.section.key, showAudit ? 'audit' : tab)} replace />;
  }

  const tabInfo = SETTINGS_TABS.find((entry) => entry.value === tab) ?? SETTINGS_TABS[0];
  const panel = (id: SettingsTab) => ({
    display: !showAudit && tab === id ? 'flex' : 'none',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
  });

  return (
    <PageLayout breadcrumbs={[{ label: workspace.name }, { label: section.name }, { label: 'Settings' }]}>
      <Box sx={{ pt: '30px', flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Typography variant="h1" component="h1">
            {section.name} settings
          </Typography>
          <BackButton to={paths.section(section.key)} label="Back to section" />
        </Box>
        <Typography variant="body2" color="text.secondary">
          {showAudit ? AUDIT_DESCRIPTION : tabInfo.description}
        </Typography>
      </Box>
      {canViewAudit && (
        <Tabs
          value={showAudit ? 'audit' : 'settings'}
          onChange={(_event, next: string) => setSearchParams(next === 'audit' ? { tab: 'audit' } : {}, { replace: true })}
          aria-label="Settings or audit log"
          sx={{ mt: 3, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab value="settings" label="Settings" />
          <Tab value="audit" label="Audit log" />
        </Tabs>
      )}
      {!showAudit && (
        <Box sx={{ mt: canViewAudit ? 3 : 4, flexShrink: 0 }}>
          <SettingsTabSelect
            tabs={SETTINGS_TABS}
            value={tab}
            divider={canViewAudit ? 'select' : 'full'}
            onChange={(next) => setSearchParams(next === 'general' ? {} : { tab: next }, { replace: true })}
          />
        </Box>
      )}
      <Box sx={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ ...panel('general'), overflowY: 'auto', ...thinScrollbar }}>
          <GeneralTab
            workspaceId={workspace.id}
            section={section}
            canEdit={hasPermission(permissions, PERMISSION.sectionSettingsEdit)}
            onSaved={handleSectionSaved}
            onNotice={setNotice}
          />
        </Box>
        <Box sx={panel('members')}>
          <MembersRolesTab
            workspaceId={workspace.id}
            section={section}
            roles={data.roles}
            catalog={data.permissionCatalog}
            canEdit={hasPermission(permissions, PERMISSION.membersManage)}
            patchData={patchData}
            onNotice={setNotice}
            onMembersChanged={refresh}
          />
        </Box>
        <Box sx={panel('category')}>
          <CategoryTab
            workspaceId={workspace.id}
            section={section}
            categories={data.categories}
            canEdit={hasPermission(permissions, PERMISSION.categoriesManage)}
            patchData={patchData}
            onNotice={setNotice}
          />
        </Box>
        {showAudit && (
          <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <AuditTab workspaceId={workspace.id} sectionId={section.id} />
          </Box>
        )}
      </Box>
      {toast}
    </PageLayout>
  );
}
