'use client';

const SYNC_ENDPOINT = '/api/devices-sync';

export const REMOTE_SYNC_CLIENT_ID =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `cli_${Math.random().toString(36).slice(2)}_${Date.now()}`;

let _knownVersion = null;

export function getKnownRemoteSyncVersion() {
    return _knownVersion;
}

export function setKnownRemoteSyncVersion(version) {
    if (typeof version === 'number' && Number.isFinite(version)) {
        _knownVersion = version;
    }
}

export function getSyncAuthToken() {
    if (typeof window === 'undefined') return '';
    try {
        return localStorage.getItem('accessToken') || '';
    } catch {
        return '';
    }
}

export async function fetchRemoteDevicesSyncState(token) {
    const authToken = token || getSyncAuthToken();
    if (!authToken) return null;
    try {
        const res = await fetch(SYNC_ENDPOINT, {
            method: 'GET',
            headers: { Authorization: `Bearer ${authToken}` },
            cache: 'no-store',
        });
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    }
}

export async function notifyRemoteDevicesChanged(action = 'update') {
    const authToken = getSyncAuthToken();
    if (!authToken) return null;
    try {
        const res = await fetch(SYNC_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ senderId: REMOTE_SYNC_CLIENT_ID, action }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (typeof data?.version === 'number') {
            setKnownRemoteSyncVersion(data.version);
        }
        return data;
    } catch {
        return null;
    }
}
