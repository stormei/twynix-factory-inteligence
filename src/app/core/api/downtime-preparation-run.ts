import type { DowntimeJournal } from '../../factory/model/downtime-review.js';

interface PreparationRun {
  days: readonly string[];
  prepare: (day: string) => Promise<DowntimeJournal>;
  isActive: () => boolean;
  shouldPause: () => boolean;
  onBatch: (day: string, batch: number) => void;
  onSaved: (journal: DowntimeJournal, completed: number) => void;
}
/** Sequential transport of authoritative server batches. Never abort an ambiguous in-flight write. */
export async function runDowntimePreparation(
  run: PreparationRun,
): Promise<'ready' | 'paused' | 'cancelled'> {
  let completed = 0;
  for (const day of run.days) {
    let ready = false;
    for (let batch = 1; batch <= 100; batch++) {
      if (!run.isActive()) return 'cancelled';
      if (run.shouldPause()) return 'paused';
      run.onBatch(day, batch);
      const journal = await run.prepare(day);
      if (!run.isActive()) return 'cancelled';
      ready = journal.periods.some(
        (period) => period.periodId === day && period.status === 'READY',
      );
      if (ready) completed++;
      run.onSaved(journal, completed);
      if (ready) break;
    }
    if (!ready) throw new Error('Processing limit reached. Generate again to continue.');
  }
  return 'ready';
}
