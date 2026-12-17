// Kho lưu trữ offline (IndexedDB): lưu chữ của truyện đã tải. Không có IndexedDB (trình duyệt cũ/kiểm thử) thì dùng bộ nhớ tạm.
(() => {
  const DB = 'docvanban', TABLE = 'books';
  const mem = new Map();
  const open = () => new Promise((resolve, reject) => {
    const r = window.indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(TABLE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  const run = async (mode, fn) => {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(TABLE, mode), req = fn(tx.objectStore(TABLE));
        tx.oncomplete = () => resolve(req && 'result' in req ? req.result : undefined);
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } finally { db.close(); }
  };
  const has = () => typeof window.indexedDB !== 'undefined' && window.indexedDB;
  window.Store = {
    put: (k, v) => has() ? run('readwrite', s => s.put(v, k)).then(() => undefined) : Promise.resolve(void mem.set(k, v)),
    get: k => has() ? run('readonly', s => s.get(k)) : Promise.resolve(mem.get(k)),
    del: k => has() ? run('readwrite', s => s.delete(k)).then(() => undefined) : Promise.resolve(void mem.delete(k)),
    keys: () => has() ? run('readonly', s => s.getAllKeys()) : Promise.resolve([...mem.keys()])
  };
})();
