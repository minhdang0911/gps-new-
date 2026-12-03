const IDB_NAME = 'iky_overview_idb_v1';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'latest';
const MAX_CACHE_AGE_MS = 24 * 60 * 60 * 1000;

function openOverviewDb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
        try {
            const req = indexedDB.open(IDB_NAME, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(IDB_STORE)) {
                    db.createObjectStore(IDB_STORE);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
}

export async function loadOverviewIdbCache() {
    const db = await openOverviewDb();
    if (!db) return null;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
            req.onsuccess = () => {
                db.close();
                const val = req.result;
                if (!val || !Array.isArray(val.devices)) return resolve(null);
                if (val.savedAt && Date.now() - val.savedAt > MAX_CACHE_AGE_MS) return resolve(null);
                resolve({
                    devices: val.devices,
                    cruiseByImei: val.cruiseByImei && typeof val.cruiseByImei === 'object' ? val.cruiseByImei : {},
                });
            };
            req.onerror = () => {
                db.close();
                resolve(null);
            };
        } catch {
            db.close();
            resolve(null);
        }
    });
}

export async function saveOverviewIdbCache({ devices, cruiseByImei }) {
    if (!Array.isArray(devices)) return;
    const db = await openOverviewDb();
    if (!db) return;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(
                { devices, cruiseByImei: cruiseByImei || {}, savedAt: Date.now() },
                IDB_KEY,
            );
            tx.oncomplete = () => {
                db.close();
                resolve(true);
            };
            tx.onerror = () => {
                db.close();
                resolve(false);
            };
        } catch {
            db.close();
            resolve(false);
        }
    });
}
