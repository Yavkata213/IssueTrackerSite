import { paths } from '../../app/paths';
import type { Preset } from '../../types';

/** Message to show when the link was copied. */
export const SHARE_LINK_COPIED = 'Link copied. Anyone in this workspace can open it.';

/** Message to show when the clipboard refused the link. */
export const SHARE_LINK_FAILED = 'The link could not be copied.';

/** Copies the link a preset is shared with to the clipboard. Rejects when the browser refuses. */
export function copyShareLink(preset: Preset): Promise<void> {
  return navigator.clipboard.writeText(`${window.location.origin}${paths.sharedPreset(preset.shareToken)}`);
}
