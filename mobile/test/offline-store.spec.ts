import { flushOfflineNotes, MemoryOfflineStore } from '../src/offline-store';

describe('CareLink Offline SQLite Queue', () => {
  it('queues offline visit notes and flushes them in order', async () => {
    const store = new MemoryOfflineStore();
    await store.enqueue({
      clientNoteId: 'c1',
      visitId: 'v1',
      spo2: 96,
      systolicBp: 124,
      painScore: 2,
      clinicalNote: 'First offline note',
      createdAt: '2026-12-20T10:00:00Z',
    });
    await store.enqueue({
      clientNoteId: 'c2',
      visitId: 'v1',
      spo2: 94,
      systolicBp: 130,
      painScore: 3,
      clinicalNote: 'Second offline note',
      createdAt: '2026-12-20T10:05:00Z',
    });

    expect(await store.listPending()).toHaveLength(2);

    const syncedIds: string[] = [];
    const count = await flushOfflineNotes(store, async (note) => {
      syncedIds.push(note.clientNoteId);
    });

    expect(count).toBe(2);
    expect(syncedIds).toEqual(['c1', 'c2']);
    expect(await store.listPending()).toHaveLength(0);
  });
});
