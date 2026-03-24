const DB_NAME = 'reciting2-audio';
const DB_VERSION = 1;
const STORE_NAME = 'audio-blobs';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAudioBlobs(sessionId: string, blobs: Blob[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  for (let i = 0; i < blobs.length; i++) {
    store.put(blobs[i], `${sessionId}-${i}`);
  }
  store.put(blobs.length, `${sessionId}-count`);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAudioBlobs(sessionId: string): Promise<Blob[]> {
  const db = await openDB();
  // First transaction: get count
  const count = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(`${sessionId}-count`);
    req.onsuccess = () => resolve(req.result ?? 0);
    req.onerror = () => reject(req.error);
  });
  // Second transaction: issue all get requests synchronously, then await tx completion
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const results: Blob[] = new Array(count);
    for (let i = 0; i < count; i++) {
      const req = store.get(`${sessionId}-${i}`);
      req.onsuccess = () => { results[i] = req.result; };
    }
    tx.oncomplete = () => resolve(results);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteAudioBlobs(sessionId: string): Promise<void> {
  const db = await openDB();
  // First transaction: get count
  const count = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(`${sessionId}-count`);
    req.onsuccess = () => resolve(req.result ?? 0);
    req.onerror = () => reject(req.error);
  });
  // Second transaction: issue all deletes synchronously
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (let i = 0; i < count; i++) {
      store.delete(`${sessionId}-${i}`);
    }
    store.delete(`${sessionId}-count`);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function cleanupOldAudio(currentSessionIds: string[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);

  const allKeysReq = store.getAllKeys();
  const allKeys: IDBValidKey[] = await new Promise((resolve, reject) => {
    allKeysReq.onsuccess = () => resolve(allKeysReq.result);
    allKeysReq.onerror = () => reject(allKeysReq.error);
  });

  const orphanPrefixes = new Set<string>();
  for (const key of allKeys) {
    const keyStr = String(key);
    const prefix = keyStr.replace(/-\d+$|-count$/, '');
    if (!currentSessionIds.includes(prefix)) {
      orphanPrefixes.add(prefix);
    }
  }

  for (const key of allKeys) {
    const keyStr = String(key);
    const prefix = keyStr.replace(/-\d+$|-count$/, '');
    if (orphanPrefixes.has(prefix)) {
      store.delete(key);
    }
  }

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
