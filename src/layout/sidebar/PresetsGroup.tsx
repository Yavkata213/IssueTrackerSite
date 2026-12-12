import { useEffect, useState } from 'react';
import { listPresets, onPresetsChanged } from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import type { Preset } from '../../types';
import { CollapsibleGroup } from './CollapsibleGroup';
import { isGroupExpanded } from './groupState';
import { NavItem } from './NavItem';

const STORAGE_KEY = 'presets';

/** The link to the page that manages the presets, then the person's own presets as links. */
export function PresetsGroup() {
  const { workspace } = useWorkspace();
  const [open, setOpen] = useState(() => isGroupExpanded(STORAGE_KEY));
  const [presets, setPresets] = useState<Preset[]>([]);
  // Presets are created, renamed and deleted on their own pages: asking again is triggered by that change.
  const [version, setVersion] = useState(0);
  useEffect(() => onPresetsChanged(() => setVersion((value) => value + 1)), []);

  // Asked for while the group is open, and again after every change of a preset.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    listPresets(workspace.id)
      .then((result) => {
        if (!cancelled) setPresets(result);
      })
      .catch(() => {
        if (!cancelled) setPresets([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, workspace.id, version]);

  return (
    <CollapsibleGroup storageKey={STORAGE_KEY} title="Presets" onToggle={setOpen}>
      <NavItem to={paths.presets} label="View all presets" />
      {presets.map((preset) => (
        <NavItem key={preset.id} to={paths.preset(preset.id)} label={preset.name.trim() || 'Untitled preset'} />
      ))}
    </CollapsibleGroup>
  );
}
