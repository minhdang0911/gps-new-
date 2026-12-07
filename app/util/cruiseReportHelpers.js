export const pad2 = (n) => String(n).padStart(2, '0');

export const safeStr = (v) => (v == null ? '' : String(v));

/**
 * Format device timestamps (`YYMMDDHHmmss` / `YYYYMMDDHHmmss` / ISO) into `HH:mm:ss DD/MM/YYYY`.
 */
export const formatExcelTime = (input) => {
    if (!input) return '';

    const str = String(input).trim();
    const numOnlyMatch = str.match(/^(\d{12}|\d{14})$/);
    if (numOnlyMatch) {
        const isShort = str.length === 12;
        const offset = isShort ? 2 : 4;
        const YY = isShort ? '20' + str.slice(0, 2) : str.slice(0, 4);
        const MM = str.slice(offset, offset + 2);
        const DD = str.slice(offset + 2, offset + 4);
        const HH = str.slice(offset + 4, offset + 6);
        const mi = str.slice(offset + 6, offset + 8);
        const ss = str.slice(offset + 8, offset + 10);
        return `${HH}:${mi}:${ss} ${DD}/${MM}/${YY}`;
    }

    const d = new Date(input);
    if (Number.isNaN(d.getTime())) return safeStr(input);

    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())} ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
};

const isValidPoint = (p) => typeof p?.lat === 'number' && typeof p?.lon === 'number';

/**
 * Downsample route points to at most `maxPoints` while preserving endpoints and spacing.
 */
export const reducePointsForExcel = (points, distanceMetersFn, maxPoints = 2000) => {
    if (!Array.isArray(points) || points.length <= maxPoints) return points;
    if (typeof distanceMetersFn !== 'function') return points.slice(0, maxPoints);

    const filterByDist = (thresholdM) => {
        const out = [];
        let last = null;

        for (let i = 0; i < points.length; i++) {
            const p = points[i];
            if (!isValidPoint(p)) continue;

            if (!last || distanceMetersFn({ lat: last.lat, lon: last.lon }, { lat: p.lat, lon: p.lon }) >= thresholdM) {
                out.push(p);
                last = p;
            }
        }

        const lastValid = [...points].reverse().find(isValidPoint);
        if (lastValid && out[out.length - 1] !== lastValid) out.push(lastValid);
        return out;
    };

    let lo = 0;
    let hi = 2000;
    while (filterByDist(hi).length > maxPoints && hi < 100000) hi *= 2;

    let best = filterByDist(hi);
    for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2;
        const filtered = filterByDist(mid);
        if (filtered.length <= maxPoints) {
            best = filtered;
            hi = mid;
        } else {
            lo = mid;
        }
    }

    return best.length > maxPoints ? best.slice(0, maxPoints) : best;
};
