// util/deviceCache.js
'use client';

const CACHE_KEY = 'iky_devices_cache_v1';
const CACHE_TS_KEY = 'iky_devices_ts_v1';
const SYNC_CHANNEL = 'iky_devices_sync';
const SYNC_EVENT = 'iky:devices-changed';

let _memoryCache = null;
let _memoryCacheTs = null;

function readStorageTs() {
    if (typeof window === 'undefined') return null;
    try {
        return localStorage.getItem(CACHE_TS_KEY);
    } catch {
        return null;
    }
}

export function getCachedDevices() {
    const storageTs = readStorageTs();
    if (_memoryCache && Array.isArray(_memoryCache) && _memoryCache.length > 0 && (!storageTs || storageTs === _memoryCacheTs)) {
        return _memoryCache;
    }
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                _memoryCache = parsed;
                _memoryCacheTs = storageTs;
                return parsed;
            }
        }
    } catch {
        // ignore parse error
    }
    return [];
}

export function setCachedDevices(devices) {
    if (!Array.isArray(devices) || !devices.length) return;
    _memoryCache = devices;
    if (typeof window === 'undefined') return;
    try {
        const ts = String(Date.now());
        _memoryCacheTs = ts;
        localStorage.setItem(CACHE_KEY, JSON.stringify(devices));
        localStorage.setItem(CACHE_TS_KEY, ts);
    } catch {
        // ignore quota error
    }
}

export function addOrUpdateDeviceInCache(device) {
    if (!device || !device._id) return;
    const current = getCachedDevices();
    const idx = current.findIndex((d) => d._id === device._id);
    let next;
    if (idx >= 0) {
        next = [...current];
        next[idx] = { ...next[idx], ...device };
    } else {
        next = [device, ...current];
    }
    setCachedDevices(next);
}

export function removeDeviceFromCache(deviceId) {
    if (!deviceId) return;
    const current = getCachedDevices();
    const next = current.filter((d) => d._id !== deviceId);
    if (next.length === 0) {
        clearDeviceCache();
        return;
    }
    setCachedDevices(next);
}

export function clearDeviceCache() {
    _memoryCache = null;
    _memoryCacheTs = null;
    if (typeof window === 'undefined') return;
    try {
        localStorage.removeItem(CACHE_KEY);
        localStorage.removeItem(CACHE_TS_KEY);
    } catch {
        // ignore
    }
}

export function broadcastDevicesSync(detail) {
    if (typeof window === 'undefined') return;
    const payload = detail || { type: 'refresh', ts: Date.now() };
    try {
        window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: payload }));
    } catch {}
    try {
        if (typeof BroadcastChannel !== 'undefined') {
            const ch = new BroadcastChannel(SYNC_CHANNEL);
            ch.postMessage(payload);
            ch.close();
        }
    } catch {}
}

export function subscribeDevicesSync(handler) {
    if (typeof window === 'undefined' || typeof handler !== 'function') return () => {};
    const onLocal = (e) => handler(e?.detail || {});
    window.addEventListener(SYNC_EVENT, onLocal);

    let ch = null;
    if (typeof BroadcastChannel !== 'undefined') {
        try {
            ch = new BroadcastChannel(SYNC_CHANNEL);
            ch.onmessage = (e) => handler(e?.data || {});
        } catch {
            ch = null;
        }
    }

    return () => {
        window.removeEventListener(SYNC_EVENT, onLocal);
        try { ch?.close(); } catch {}
    };
}
