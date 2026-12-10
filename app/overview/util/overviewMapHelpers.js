/**
 * @file overviewMapHelpers.js
 * @description Shared online check, coordinate bounds calculation, and zone/device row builders for Overview map.
 */

import { ONLINE_THRESHOLD_MS } from '../../lib/constants';

export function isOnlineCruise(cruise) {
    if (!cruise) return false;
    const updated = cruise.updatedAt || cruise.createdAt;
    if (!updated) return false;
    return Date.now() - new Date(updated).getTime() < ONLINE_THRESHOLD_MS;
}

export function collectDeviceCoords(devicesList = [], cruiseByImei = {}) {
    const coords = [];
    for (let i = 0; i < devicesList.length; i += 1) {
        const d = devicesList[i];
        const c = cruiseByImei?.[d?.imei];
        const lat = Number(c?.lat);
        const lon = Number(c?.lon);
        if (Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0 && lon !== 0) {
            coords.push([lat, lon]);
        }
    }
    return coords;
}

export function fitBoundsAvoidingPanel(leafletMap, coords, { isMobile = false, maxZoom = 15.5, singleZoom = 15.5 } = {}) {
    if (!leafletMap || leafletMap._removed || !Array.isArray(coords) || coords.length === 0) return false;
    if (coords.length === 1) {
        try {
            leafletMap.setView(coords[0], singleZoom, { animate: true });
            return true;
        } catch {
            return false;
        }
    }

    const paddingTopLeft = isMobile ? [20, 44] : [268, 48];
    const paddingBottomRight = isMobile ? [20, 36] : [48, 48];
    try {
        leafletMap.fitBounds(coords, {
            paddingTopLeft,
            paddingBottomRight,
            maxZoom,
            animate: true,
        });
        return true;
    } catch {
        return false;
    }
}

export function buildZoneStats(groups = {}, isProvince = true) {
    return Object.entries(groups).map(([groupKey, entry]) => {
        const items = entry?.items || [];
        const online = items.filter((i) => isOnlineCruise(i.cruise)).length;
        const id = isProvince
            ? entry.province?.id
            : (entry.district?.id || entry.district?.properties?.ma_huyen || groupKey);
        const name = isProvince
            ? (entry.province?.full_name || 'Tỉnh')
            : (entry.district?.name || entry.district?.properties?.ten_huyen || 'Quận/Huyện');
        return {
            id,
            groupKey,
            name,
            total: items.length,
            online,
            offline: items.length - online,
        };
    });
}

export function buildDeviceZoneRows(devicesList = [], cruiseByImei = {}) {
    return devicesList.map((device) => {
        const cruise = cruiseByImei?.[device?.imei] || null;
        const online = isOnlineCruise(cruise);
        const moving = online && cruise?.acc === 0;
        return {
            id: device?._id || device?.imei,
            name: device?.license_plate || device?.imei || '—',
            imei: device?.imei || '',
            isDevice: true,
            online: online ? 1 : 0,
            offline: online ? 0 : 1,
            total: 1,
            moving,
            speed: cruise?.spd ?? null,
            hasCoords: Number.isFinite(Number(cruise?.lat)) && Number.isFinite(Number(cruise?.lon)),
            device,
            cruise,
        };
    });
}
