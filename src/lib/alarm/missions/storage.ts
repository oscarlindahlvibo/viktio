export const PHOTO_REFERENCE_COUNT = 3;

export type PhotoReference = {
  id: string;
  embeddings: number[][];
  thumbnail: string;
};

const STORE = 'photo-references';

export function createPhotoStore(factory: IDBFactory) {
  async function withStore<T>(
    mode: IDBTransactionMode,
    request: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = factory.open('viktio-alarm-missions', 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'id' });
      open.onerror = () => reject(open.error);
      open.onsuccess = () => resolve(open.result);
    });

    try {
      return await new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'));
        const operation = request(transaction.objectStore(STORE));
        transaction.oncomplete = () => resolve(operation.result);
      });
    } finally {
      db.close();
    }
  }

  return {
    load: (id: string) => withStore<PhotoReference | undefined>('readonly', (store) => store.get(id)),
    save: async (reference: PhotoReference) => {
      await withStore('readwrite', (store) => store.add(reference));
    },
  };
}

export function photoStore() {
  return createPhotoStore(window.indexedDB);
}
