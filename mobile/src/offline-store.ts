export interface OfflineVisitNote {
  clientNoteId: string;
  visitId: string;
  spo2: number;
  systolicBp: number;
  painScore: number;
  clinicalNote: string;
  createdAt: string;
}

export interface OfflineStorageAdapter {
  enqueue(note: OfflineVisitNote): Promise<void>;
  listPending(): Promise<OfflineVisitNote[]>;
  remove(clientNoteId: string): Promise<void>;
}

export class MemoryOfflineStore implements OfflineStorageAdapter {
  private items: OfflineVisitNote[] = [];

  async enqueue(note: OfflineVisitNote): Promise<void> {
    this.items = [...this.items.filter((i) => i.clientNoteId !== note.clientNoteId), note];
  }

  async listPending(): Promise<OfflineVisitNote[]> {
    return [...this.items];
  }

  async remove(clientNoteId: string): Promise<void> {
    this.items = this.items.filter((i) => i.clientNoteId !== clientNoteId);
  }
}

export async function createOfflineStore(): Promise<OfflineStorageAdapter> {
  if (process.env.EXPO_OS === 'web' || typeof window !== 'undefined') {
    return new MemoryOfflineStore();
  }
  try {
    const SQLite = await import('expo-sqlite');
    const db = await SQLite.openDatabaseAsync('carelink_offline.db');
    await db.execAsync(
      `CREATE TABLE IF NOT EXISTS offline_notes (
        client_note_id TEXT PRIMARY KEY NOT NULL,
        visit_id TEXT NOT NULL,
        spo2 INTEGER NOT NULL,
        systolic_bp INTEGER NOT NULL,
        pain_score INTEGER NOT NULL,
        clinical_note TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
    );
    return {
      async enqueue(note) {
        await db.runAsync(
          `INSERT OR REPLACE INTO offline_notes (client_note_id, visit_id, spo2, systolic_bp, pain_score, clinical_note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [note.clientNoteId, note.visitId, note.spo2, note.systolicBp, note.painScore, note.clinicalNote, note.createdAt],
        );
      },
      async listPending() {
        const rows = await db.getAllAsync<{
          client_note_id: string;
          visit_id: string;
          spo2: number;
          systolic_bp: number;
          pain_score: number;
          clinical_note: string;
          created_at: string;
        }>('SELECT * FROM offline_notes ORDER BY created_at ASC');
        return rows.map((r) => ({
          clientNoteId: r.client_note_id,
          visitId: r.visit_id,
          spo2: r.spo2,
          systolicBp: r.systolic_bp,
          painScore: r.pain_score,
          clinicalNote: r.clinical_note,
          createdAt: r.created_at,
        }));
      },
      async remove(clientNoteId) {
        await db.runAsync('DELETE FROM offline_notes WHERE client_note_id = ?', [clientNoteId]);
      },
    };
  } catch {
    return new MemoryOfflineStore();
  }
}

export async function flushOfflineNotes(
  store: OfflineStorageAdapter,
  syncFn: (note: OfflineVisitNote) => Promise<void>,
): Promise<number> {
  const pending = await store.listPending();
  let synced = 0;
  for (const note of pending) {
    await syncFn(note);
    await store.remove(note.clientNoteId);
    synced += 1;
  }
  return synced;
}
