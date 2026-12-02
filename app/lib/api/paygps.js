import { useAuthStore } from '../../stores/authStore';

const PAYGPS_EXP_CACHE_KEY = 'iky_paygps_exp_cache_v1';

function getClientAccessToken() {
    if (typeof window !== 'undefined') {
        const localToken = localStorage.getItem('accessToken');
        if (localToken) return localToken;
    }
    return useAuthStore.getState().accessToken || '';
}

export function getCachedPaygpsExpMap() {
    if (typeof window === 'undefined') return {};
    try {
        const raw = localStorage.getItem(PAYGPS_EXP_CACHE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
        return {};
    }
}

export function saveCachedPaygpsExpMap(expMap) {
    if (typeof window === 'undefined' || !expMap || typeof expMap !== 'object') return;
    try {
        localStorage.setItem(PAYGPS_EXP_CACHE_KEY, JSON.stringify(expMap));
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
