export interface MachineNote {
  id: string;
  text: string;
  kind: 'NOTE' | 'HANDOVER';
  actorId: string;
  actorLabel: string;
  at: number;
  eventStart?: number;
  eventEnd?: number;
  resolvedAt?: number;
  resolvedBy?: string;
}
export interface MachineNotesJournal {
  schemaVersion: 1;
  revision: number;
  notes: MachineNote[];
}
export function parseMachineNotes(raw: unknown): MachineNotesJournal {
  const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (
    !value ||
    value.schemaVersion !== 1 ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 0 ||
    !Array.isArray(value.notes) ||
    value.notes.length > 200
  )
    throw new Error('Machine notes could not be read.');
  const ids = new Set<string>();
  for (const note of value.notes) {
    if (
      typeof note.id !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(note.id) ||
      ids.has(note.id) ||
      !['NOTE', 'HANDOVER'].includes(note.kind) ||
      typeof note.text !== 'string' ||
      !note.text.trim() ||
      note.text.length > 2000 ||
      typeof note.actorId !== 'string' ||
      !note.actorId ||
      typeof note.actorLabel !== 'string' ||
      !Number.isSafeInteger(note.at) ||
      note.at <= 0
    )
      throw new Error('Invalid machine note.');
    if (
      (note.eventStart !== undefined || note.eventEnd !== undefined) &&
      (!Number.isSafeInteger(note.eventStart) ||
        !Number.isSafeInteger(note.eventEnd) ||
        note.eventEnd <= note.eventStart)
    )
      throw new Error('Invalid note context.');
    if (
      note.resolvedAt !== undefined &&
      (!Number.isSafeInteger(note.resolvedAt) ||
        note.resolvedAt < note.at ||
        typeof note.resolvedBy !== 'string' ||
        !note.resolvedBy)
    )
      throw new Error('Invalid resolution.');
    ids.add(note.id);
  }
  return value;
}

export type NoteScope = 'all' | 'open' | 'resolved' | 'notes';
/** Search/filter trusted records only. Resolution is the saved server field, never inferred. */
export function filterMachineNotes(
  notes: readonly MachineNote[],
  scope: NoteScope = 'all',
  query = '',
) {
  const search = query.trim().toLocaleLowerCase();
  return [...notes]
    .filter(
      (note) =>
        (scope === 'all' ||
          (scope === 'notes'
            ? note.kind === 'NOTE'
            : note.kind === 'HANDOVER' &&
              (scope === 'open' ? !note.resolvedAt : !!note.resolvedAt))) &&
        (!search || `${note.text} ${note.actorLabel}`.toLocaleLowerCase().includes(search)),
    )
    .sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
}
