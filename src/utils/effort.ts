/** Effort is stored in hours; people read and type it as weeks, days and hours. */
export const HOURS_PER_DAY = 8;
export const DAYS_PER_WEEK = 5;
const HOURS_PER_WEEK = HOURS_PER_DAY * DAYS_PER_WEEK;

const NUMBER = '(\\d+(?:\\.\\d+)?)';
// "1w 3d 4h", "2d", "6h" or a bare number (hours); every part is optional, the order is fixed.
const EFFORT_TEXT = new RegExp(`^(?:${NUMBER}\\s*w)?\\s*(?:${NUMBER}\\s*d)?\\s*(?:${NUMBER}\\s*h?)?$`, 'i');

/** 52 becomes "1w 1d 4h", 8 becomes "1d", 0 becomes "0h". */
export function formatEffort(hours: number): string {
  const weeks = Math.floor(hours / HOURS_PER_WEEK);
  const afterWeeks = hours - weeks * HOURS_PER_WEEK;
  const days = Math.floor(afterWeeks / HOURS_PER_DAY);
  const rest = Math.round((afterWeeks - days * HOURS_PER_DAY) * 100) / 100;

  const parts: string[] = [];
  if (weeks > 0) parts.push(`${weeks}w`);
  if (days > 0) parts.push(`${days}d`);
  if (rest > 0 || parts.length === 0) parts.push(`${rest}h`);
  return parts.join(' ');
}

/** The hours behind text such as "1w 3d" or "6h"; `null` when the text is not an effort. */
export function parseEffort(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (clean === '') return null;
  const match = EFFORT_TEXT.exec(clean);
  if (!match) return null;
  const [, weeks, days, hours] = match.map((part) => (part === undefined ? 0 : Number(part)));
  return Math.round((weeks * HOURS_PER_WEEK + days * HOURS_PER_DAY + hours) * 100) / 100;
}
