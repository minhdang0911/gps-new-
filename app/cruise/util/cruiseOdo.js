/**
 * Parse a point's ODO (`mil`) reading into a non-negative finite number.
 * Returns `null` for missing/empty/non-numeric values (so `null` is not treated as `0`).
 *
 * @param {*} value
 * @returns {number | null}
 */
export const parseValidMil = (value) => {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
        return null;
    }
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 ? num : null;
};

const isTransientZeroDrop = (currMil, lastPositiveMil, currTimeMs, lastPositiveTimeMs) => {
    if (lastPositiveMil <= 0 || currMil < lastPositiveMil) return false;

    const deltaFromLast = currMil - lastPositiveMil;
    if (Number.isFinite(currTimeMs) && Number.isFinite(lastPositiveTimeMs) && currTimeMs > lastPositiveTimeMs) {
        const elapsedHours = Math.max(1 / 60, (currTimeMs - lastPositiveTimeMs) / 3600000);
        const maxPlausibleKm = Math.max(5, elapsedHours * 200);
        return currMil > maxPlausibleKm && deltaFromLast <= maxPlausibleKm;
    }

    return currMil > 50 && deltaFromLast < currMil * 0.1;
};

/**
 * Summarize ODO (`mil`) readings and distance (km) across chronologically sorted route points.
 * - Skips leading/middle/trailing points with missing/`null` `mil` (never coerces `null` to `0`).
 * - Matches `lastMil - firstMil` for monotonic cumulative ODOs.
 * - Accumulates across counter resets (e.g. per-trip / ACC off / reboot resets to 0)
 *   while ignoring isolated transient `0` glitch packets in large cumulative ODOs.
 *
 * @param {Array} points
 * @returns {{
 *   distanceKm: number | null,
 *   firstMil: number | null,
 *   lastMil: number | null,
 *   firstIndex: number,
 *   lastIndex: number,
 *   validCount: number,
 *   totalCount: number,
 * }}
 */
export const summarizeRouteOdo = (points) => {
    const totalCount = Array.isArray(points) ? points.length : 0;
    if (!totalCount) {
        return {
            distanceKm: null,
            firstMil: null,
            lastMil: null,
            firstIndex: -1,
            lastIndex: -1,
            validCount: 0,
            totalCount: 0,
        };
    }

    let firstMil = null;
    let lastMil = null;
    let firstIndex = -1;
    let lastIndex = -1;
    let validCount = 0;
    let totalKm = 0;
    let prevMil = null;
    let lastPositiveMil = 0;
    let lastPositiveTimeMs = NaN;
    let sawZeroSincePositive = false;

    for (let i = 0; i < totalCount; i++) {
        const point = points[i];
        const currMil = parseValidMil(point?.mil);
        if (currMil === null) continue;

        validCount += 1;
        lastMil = currMil;
        lastIndex = i;

        const currTimeMs = Number(point?.__timeMs);
        if (firstIndex === -1) {
            firstIndex = i;
            firstMil = currMil;
            prevMil = currMil;
            if (currMil > 0) {
                lastPositiveMil = currMil;
                lastPositiveTimeMs = currTimeMs;
            }
            continue;
        }

        if (currMil === 0) {
            if (lastPositiveMil > 0) sawZeroSincePositive = true;
            prevMil = 0;
            continue;
        }

        if (sawZeroSincePositive) {
            sawZeroSincePositive = false;
            if (isTransientZeroDrop(currMil, lastPositiveMil, currTimeMs, lastPositiveTimeMs)) {
                totalKm += currMil - lastPositiveMil;
            } else {
                totalKm += currMil;
            }
        } else if (currMil >= prevMil) {
            totalKm += currMil - prevMil;
        } else if (currMil < prevMil * 0.5) {
            // Missed a 0 packet during a mid-route counter reset
            totalKm += currMil;
        } else {
            // Minor jitter dip: keep higher prevMil baseline so next point doesn't double-count
            continue;
        }

        prevMil = currMil;
        lastPositiveMil = currMil;
        lastPositiveTimeMs = currTimeMs;
    }

    return {
        distanceKm: validCount > 0 ? totalKm : null,
        firstMil,
        lastMil,
        firstIndex,
        lastIndex,
        validCount,
        totalCount,
    };
};

/**
 * Compute ODO distance (km) across chronologically sorted route points.
 *
 * @param {Array} points
 * @returns {number | null} Distance in km, or `null` if no valid `mil` reading exists.
 */
export const calcOdoDistanceKm = (points) => summarizeRouteOdo(points).distanceKm;
