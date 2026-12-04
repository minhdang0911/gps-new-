import { matchesDeviceExpirationFilter } from '../../monitor/util/monitorExpiration';

/**
 * Attach PayGPS expiration fields to devices (strictly from expByImei to match Overview & Monitor),
 * optionally filter by expiration status, and slice for pagination when expFilter is active.
 */
export function applyManageDevicesExpiration({
    rawDevices = [],
    expByImei = {},
    expFilter = 'all',
    currentPage = 1,
    pageSize = 10,
    apiTotal = 0,
    nowMs = Date.now(),
}) {
    const merged = rawDevices.map((d) => {
        const imeiKey = d?.imei ? String(d.imei).trim() : '';
        const expInfo = imeiKey ? expByImei?.[imeiKey] : null;
        return {
            ...d,
            date_exp: expInfo?.date_exp || d?.date_exp || null,
            paygps_active: expInfo?.active ?? null,
        };
    });

    if (!expFilter || expFilter === 'all') {
        return {
            devices: merged,
            total: apiTotal || merged.length,
        };
    }

    const filtered = merged.filter((d) => matchesDeviceExpirationFilter(d, expByImei, expFilter, nowMs));

    const start = Math.max(0, (currentPage - 1) * pageSize);
    return {
        devices: filtered.slice(start, start + pageSize),
        total: filtered.length,
    };
}
