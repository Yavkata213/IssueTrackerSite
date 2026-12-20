import type { AuditEntry, SectionAuditEntry } from '../../types';

/** What a line of the audit log says, in words: who did it is shown next to it. */
export interface AuditText {
  /** The action as a sentence after the person's name, e.g. "created the role". */
  action: string;
  /** What changed, in a few words; empty when the entry has nothing more to say. */
  detail: string;
}

const WORKSPACE_ACTIONS: Record<string, string> = {
  'workspace.created': 'created the workspace',
  'workspace.updated': 'changed the workspace settings',
  'workspace.owner_transferred': 'handed the workspace over to a new owner',
  'workspace.deleted': 'deleted the workspace',
  'workspace.restored': 'restored the workspace',
  'section.created': 'created a section',
  'section.deleted': 'deleted a section',
  'section.restored': 'restored a section',
  'role.created': 'created a role',
  'role.updated': 'changed a role',
  'role.deleted': 'deleted a role',
  'member.role.changed': 'changed the role of a member',
  'invitation.created': 'invited someone',
  'invitation.resent': 'sent an invitation again',
  'invitation.revoked': 'withdrew an invitation',
  'invitation.accepted': 'accepted an invitation',
};

const SECTION_ACTIONS: Record<string, string> = {
  'section.updated': 'changed the section settings',
  'issue.created': 'created an issue',
  'issue.deleted': 'deleted an issue',
  'issue.description_restored': 'restored an earlier description of an issue',
  'attachment.added': 'added a file to an issue',
  'attachment.deleted': 'removed a file from an issue',
  'comment.added': 'wrote a comment',
  'comment.edited': 'edited a comment',
  'comment.deleted': 'deleted a comment',
  'category.created': 'created a category',
  'category.updated': 'changed a category',
  'category.deleted': 'deleted a category',
  'status.created': 'created a status',
  'status.updated': 'changed a status',
  'status.deleted': 'deleted a status',
  'status.reordered': 'changed the order of the statuses',
  'role.created': 'created a role',
  'role.updated': 'changed a role',
  'role.deleted': 'deleted a role',
  'member.added': 'added a member',
  'member.removed': 'removed a member',
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_VALUE_LENGTH = 80;

function parse(json: string | null): unknown {
  if (json === null) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** "oldName" becomes "old name". */
function words(key: string): string {
  return key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
}

function shorten(text: string): string {
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH - 1)}…` : text;
}

/** A stored value as text; ids mean nothing to a reader, so they give nothing. */
function valueText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return UUID_PATTERN.test(value) ? '' : shorten(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return shorten(JSON.stringify(value));
}

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function quoted(text: string): string {
  return text ? `“${text}”` : '';
}

function countText(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** `{"from":"A","to":"B"}` reads "A → B". */
function changeText(change: unknown): string {
  if (!isFields(change)) return '';
  return `${valueText(change.from) || '—'} → ${valueText(change.to) || '—'}`;
}

function listLength(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

function withLabel(label: string, text: string): string {
  return text ? `${label}: ${text}` : '';
}

/** The facts of a workspace entry, one reading per stored key. A key that is not known reads as "key: value". */
const WORKSPACE_FACTS: Record<string, (value: unknown) => string> = {
  // A plain name is part of the sentence ("created the role “X”"); a change reads "name: A → B".
  name: (value) => (typeof value === 'string' ? '' : withLabel('name', changeText(value))),
  slug: (value) => withLabel('address', changeText(value)),
  defaultRole: (value) => withLabel('default role', changeText(value)),
  descriptionChanged: () => 'description changed',
  logoChanged: () => 'logo changed',
  logoRemoved: () => 'logo removed',
  permissionsAdded: (value) => `added ${countText(listLength(value), 'permission')}`,
  permissionsRemoved: (value) => `removed ${countText(listLength(value), 'permission')}`,
  roleName: (value) => withLabel('role', valueText(value)),
  key: (value) => withLabel('key', valueText(value)),
  withdrawnInvitations: (value) =>
    typeof value === 'number' && value > 0 ? `${countText(value, 'open invitation')} withdrawn` : '',
  // The two halves of a role change of a member are read together below.
  from: () => '',
  to: () => '',
};

function workspaceFacts(action: string, fields: Fields): string[] {
  const facts = Object.entries(fields).map(([key, value]) => {
    const read = WORKSPACE_FACTS[key];
    return read ? read(value) : withLabel(words(key), valueText(value));
  });
  if (action === 'member.role.changed') facts.push(changeText(fields));
  return facts.filter((fact) => fact !== '');
}

/** Entries whose name is part of the sentence, with the word for what they are about. */
const NAMED_ACTIONS: Record<string, { verb: string; thing: string }> = {
  'role.created': { verb: 'created', thing: 'role' },
  'role.deleted': { verb: 'deleted', thing: 'role' },
  'section.created': { verb: 'created', thing: 'section' },
};

export function describeWorkspaceEntry(entry: AuditEntry): AuditText {
  const parsed = parse(entry.details);
  const fields = isFields(parsed) ? parsed : {};
  const action = WORKSPACE_ACTIONS[entry.action] ?? entry.action;
  const named = NAMED_ACTIONS[entry.action];
  const name = typeof fields.name === 'string' ? quoted(shorten(fields.name)) : '';
  return {
    action: named && name ? `${named.verb} the ${named.thing} ${name}` : action,
    detail: workspaceFacts(entry.action, fields).join(' · '),
  };
}

/** What a section entry is about: the part of its action before the dot, e.g. "status". */
const THINGS = new Set(['category', 'status', 'role', 'section']);

function yesNo(value: unknown): string {
  return value === true ? 'yes' : 'no';
}

/** The change of one field of a category, status, role or section, in a few words. */
function fieldFact(field: string, before: unknown, after: unknown): string {
  switch (field) {
    case 'color':
      return 'colour changed';
    case 'description':
      return 'description changed';
    case 'icon':
      return 'icon changed';
    case 'key':
      return withLabel('key', `${valueText(before) || '—'} → ${valueText(after) || '—'}`);
    case 'showOnCards':
      return `shown on cards: ${yesNo(after)}`;
    case 'isArchived':
      return after === true ? 'archived' : 'restored from the archive';
    case 'permissionsAdded':
      return `added ${countText(listLength(after), 'permission')}`;
    case 'permissionsRemoved':
      return `removed ${countText(listLength(after), 'permission')}`;
    default:
      return withLabel(words(field), `${valueText(before) || '—'} → ${valueText(after) || '—'}`);
  }
}

function sizeText(bytes: unknown): string {
  if (typeof bytes !== 'number') return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** "added a picture to an issue", with the kind and size of the file as detail. */
function describeAttachment(entry: SectionAuditEntry, action: string): AuditText {
  const file = parse(entry.newValue) ?? parse(entry.oldValue);
  if (!isFields(file)) return { action, detail: '' };
  const issue = typeof file.issueKey === 'string' ? file.issueKey : 'an issue';
  const kind = typeof file.contentType === 'string' ? (file.contentType.split('/')[1] ?? '').toUpperCase() : '';
  const wording = entry.action === 'attachment.added' ? 'added' : 'removed';
  const preposition = entry.action === 'attachment.added' ? 'to' : 'from';
  return {
    action: `${wording} ${file.inline === true ? 'a picture' : 'a file'} ${preposition} ${issue}`,
    detail: [kind, sizeText(file.sizeBytes)].filter((part) => part !== '').join(' · '),
  };
}

/** Entries about an issue (or a comment on it) say which one in the sentence. Older entries do not know it. */
const ISSUE_SENTENCES: Record<string, (key: string) => string> = {
  'issue.created': (key) => `created the issue ${key}`,
  'issue.deleted': (key) => `deleted the issue ${key}`,
  'comment.added': (key) => `wrote a comment on ${key}`,
  'comment.edited': (key) => `edited a comment on ${key}`,
  'comment.deleted': (key) => `deleted a comment on ${key}`,
};

export function describeSectionEntry(entry: SectionAuditEntry): AuditText {
  const action = SECTION_ACTIONS[entry.action] ?? entry.action;
  if (entry.action.startsWith('attachment.')) return describeAttachment(entry, action);

  const issueKey = entry.field === 'issue' ? valueText(parse(entry.newValue)) : '';
  const issueSentence = ISSUE_SENTENCES[entry.action];
  if (issueKey && issueSentence) return { action: issueSentence(issueKey), detail: '' };

  if (entry.action === 'issue.description_restored') {
    const restored = parse(entry.newValue);
    const key = isFields(restored) ? valueText(restored.issueKey) : '';
    return { action: key ? `restored an earlier description of ${key}` : action, detail: '' };
  }

  const [thing = '', verb = ''] = entry.action.split('.');
  const before = parse(entry.oldValue);
  const after = parse(entry.newValue);
  if (!THINGS.has(thing) || !entry.field) return { action, detail: '' };

  if (entry.field === 'name') {
    const oldName = quoted(valueText(before));
    const newName = quoted(valueText(after));
    if (verb === 'created' && newName) return { action: `created the ${thing} ${newName}`, detail: '' };
    if (verb === 'deleted' && oldName) return { action: `deleted the ${thing} ${oldName}`, detail: '' };
    if (verb === 'updated' && oldName && newName) {
      return { action: `renamed the ${thing} ${oldName} to ${newName}`, detail: '' };
    }
  }
  return { action, detail: fieldFact(entry.field, before, after) };
}
