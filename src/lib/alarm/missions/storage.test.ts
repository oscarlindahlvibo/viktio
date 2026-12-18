import { describe, expect, it, vi } from 'vitest';
import { createPhotoStore, type PhotoReference } from './storage';

// Fake the IndexedDB calls used by this store, including asynchronous commits and aborts.
function fakeIndexedDB() {
  const rows = new Map<string, PhotoReference>();
  let initialized = false;
  let abort = false;
  const close = vi.fn();
  const createObjectStore = vi.fn();
  const factory = {
    open: vi.fn(() => {
      const request = {} as IDBOpenDBRequest;
      const database = {
        close,
        createObjectStore,
        transaction() {
          const transaction = {
            objectStore() {
              return {
                add(value: PhotoReference) {
                  queueMicrotask(() => {
                    if (abort || rows.has(value.id)) {
                      abort = false;
                      Object.defineProperty(transaction, 'error', { value: new DOMException('Write failed', 'AbortError') });
                      transaction.onabort?.(new Event('abort'));
                    } else {
                      rows.set(value.id, structuredClone(value));
                      transaction.oncomplete?.(new Event('complete'));
                    }
                  });
                  return { result: value.id };
                },
                get(id: string) {
                  queueMicrotask(() => transaction.oncomplete?.(new Event('complete')));
                  return { result: structuredClone(rows.get(id)) };
                },
              };
            },
          } as unknown as IDBTransaction;
          return transaction;
        },
      };
      Object.defineProperty(request, 'result', { value: database });
      queueMicrotask(() => {
        if (!initialized) {
          initialized = true;
          request.onupgradeneeded?.(new Event('upgradeneeded') as IDBVersionChangeEvent);
        }
        request.onsuccess?.(new Event('success'));
      });
      return request;
    }),
  };
  return { factory: factory as unknown as IDBFactory, close, createObjectStore, abortNextWrite: () => { abort = true; } };
}

const sample: PhotoReference = { id: 'ref', embeddings: [[0, 1], [0.1, 1], [0.2, 1]], thumbnail: 'data:image/jpeg;base64,abc' };

describe('lokal bildreferens', () => {
  it('sparar referenser per id och skapar lagret en gång', async () => {
    const fake = fakeIndexedDB();
    await createPhotoStore(fake.factory).save(sample);
    const reopened = createPhotoStore(fake.factory);
    expect(await reopened.load('ref')).toEqual(sample);
    expect(await reopened.load('missing')).toBeUndefined();
    expect(fake.createObjectStore).toHaveBeenCalledExactlyOnceWith('photo-references', { keyPath: 'id' });
    expect(fake.close).toHaveBeenCalledTimes(3);
  });

  it('avvisar ett dubblerat id och behåller den befintliga referensen', async () => {
    const store = createPhotoStore(fakeIndexedDB().factory);
    await store.save(sample);
    await expect(store.save({ ...sample, thumbnail: 'other' })).rejects.toMatchObject({ name: 'AbortError' });
    expect(await store.load(sample.id)).toEqual(sample);
  });

  it('rapporterar avbruten transaktion och kan spara igen', async () => {
    const fake = fakeIndexedDB();
    const store = createPhotoStore(fake.factory);
    fake.abortNextWrite();
    await expect(store.save(sample)).rejects.toMatchObject({ name: 'AbortError' });
    expect(await store.load(sample.id)).toBeUndefined();
    await store.save(sample);
    expect(await store.load(sample.id)).toEqual(sample);
    expect(fake.close).toHaveBeenCalledTimes(4);
  });
});
