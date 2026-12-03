/** Bounded in-memory editor history. Never stores telemetry or persists drafts. */
export class DraftHistory<T> {
  private entries: T[] = [];
  private cursor = -1;
  private group = '';
  private recordedAt = 0;
  constructor(private readonly limit = 50) {
    if (!Number.isSafeInteger(limit) || limit < 2)
      throw new Error('History requires at least two entries.');
  }
  reset(value: T): void {
    this.entries = [structuredClone(value)];
    this.cursor = 0;
    this.group = '';
    this.recordedAt = 0;
  }
  get canUndo() {
    return this.cursor > 0;
  }
  get canRedo() {
    return this.cursor >= 0 && this.cursor < this.entries.length - 1;
  }
  record(value: T, group = '', now = Date.now()): void {
    if (this.cursor < 0) {
      this.reset(value);
      return;
    }
    if (JSON.stringify(value) === JSON.stringify(this.entries[this.cursor])) return;
    const atEnd = !this.canRedo;
    this.entries.splice(this.cursor + 1);
    // Coalesce consecutive typing in one field without replacing the initial baseline.
    if (
      group &&
      group === this.group &&
      atEnd &&
      this.cursor > 0 &&
      now >= this.recordedAt &&
      now - this.recordedAt < 600
    )
      this.entries[this.cursor] = structuredClone(value);
    else {
      this.entries.push(structuredClone(value));
      this.cursor++;
      if (this.entries.length > this.limit) {
        this.entries.shift();
        this.cursor--;
      }
    }
    this.group = group;
    this.recordedAt = now;
  }
  undo(): T | null {
    if (!this.canUndo) return null;
    this.cursor--;
    this.group = '';
    return structuredClone(this.entries[this.cursor]!);
  }
  redo(): T | null {
    if (!this.canRedo) return null;
    this.cursor++;
    this.group = '';
    return structuredClone(this.entries[this.cursor]!);
  }
}
