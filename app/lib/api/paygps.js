import { useAuthStore } from '../../stores/authStore';

const PAYGPS_EXP_CACHE_KEY = 'iky_paygps_exp_cache_v1';
const PAYGPS_EXP_TS_KEY = 'iky_paygps_exp_ts_v1';
const PAYGPS_EXP_STALE_MS = 5 * 60 * 1000;

let memoryExpMap = null;
let memoryExpFetchedAt = 0;
let inflightSharedPromise = null;

function getClientAccessToken() {
    if (typeof window !== 'undefined') {
        const localToken = localStorage.getItem('accessToken');
        if (localToken) return localToken;
    }
    return useAuthStore.getState().accessToken || '';
}

export function getCachedPaygpsExpMap() {
    if (memoryExpMap) return memoryExpMap;
    if (typeof window === 'undefined') return {};
    try {
        const raw = localStorage.getItem(PAYGPS_EXP_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            memoryExpMap = parsed;
            const ts = Number(localStorage.getItem(PAYGPS_EXP_TS_KEY) || 0);
            if (ts > 0) memoryExpFetchedAt = ts;
            return parsed;
        }
        return {};
    } catch {
        return {};
    }
}

export function saveCachedPaygpsExpMap(expMap, fetchedAt = Date.now()) {
    if (!expMap || typeof expMap !== 'object') return;
    memoryExpMap = expMap;
    memoryExpFetchedAt = fetchedAt;
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(PAYGPS_EXP_CACHE_KEY, JSON.stringify(expMap));
        localStorage.setItem(PAYGPS_EXP_TS_KEY, String(fetchedAt));
    } catch {}
}

export function buildPaygpsExpMap(devices = []) {
    const map = {};
    if (!Array.isArray(devices)) return map;
    for (const item of devices) {
        const imei = item?.imei ? String(item.imei).trim() : '';
        if (!imei) continue;
        map[imei] = {
            date_exp: item.date_exp || null,
            active: item.active ?? null,
        };
    }
    return map;
}

export async function getPaygpsDevicesExp() {
    const token = getClientAccessToken();
    if (!token) {
        return { configured: false, total: 0, devices: [] };
    }

    const res = await fetch('/api/paygps/devices-exp?limit=200000', {
        method: 'GET',
        headers: {
            Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
    });

    if (!res.ok) {
        return { configured: false, total: 0, devices: [] };
    }

    const data = await res.json();
    return {
        configured: Boolean(data?.configured),
        total: Number(data?.total || 0),
        devices: Array.isArray(data?.devices) ? data.devices : [],
    };
}

function isFreshExpCache() {
    const cached = getCachedPaygpsExpMap();
    if (!memoryExpFetchedAt) return false;
    return Date.now() - memoryExpFetchedAt < PAYGPS_EXP_STALE_MS && cached && typeof cached === 'object';
}

export async function getSharedPaygpsExpMap({ force = false } = {}) {
    if (!force && isFreshExpCache()) {
        return { configured: true, map: memoryExpMap };
    }

    if (!force && inflightSharedPromise) {
        return inflightSharedPromise;
    }

    const task = (async () => {
        const res = await getPaygpsDevicesExp();
        if (res?.configured) {
            const nextMap = buildPaygpsExpMap(res.devices);
            saveCachedPaygpsExpMap(nextMap, Date.now());
            return { configured: true, map: nextMap };
        }
        return { configured: false, map: getCachedPaygpsExpMap() };
    })();

    inflightSharedPromise = task;
    try {
        return await task;
    } finally {
        if (inflightSharedPromise === task) {
            inflightSharedPromise = null;
        }
    }
}
