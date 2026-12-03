/**
 * roadSnap.js
 * Dong co xu ly quy dao xe bam duong (Road-Snapping Trajectory Engine)
 * Tich hop:
 * - Adaptive Spatio-Temporal Simplification (RDP + Goc re)
 * - Mapbox Map Matching da che do (Cycling / Driving)
 * - Centripetal Catmull-Rom Spline Curve Smoothing (alpha = 0.5)
 * - Triet tieu vet cat xe ngang song / ho / nha dan (Zero-Cut Bridge)
 */

import {
    calculateDistanceMeters,
    filterStationaryAndJumps,
    simplifyTrajectoryAdaptive,
} from './trajectorySimplifier.js';
import { matchTrajectoryWithMapbox } from './mapboxMatchingClient.js';
import { smoothPolylineWithCatmullRom } from './catmullRomCurve.js';

export { filterStationaryAndJumps };

const isAcuteSpike = (a, b, c) => {
    const dAB = calculateDistanceMeters(a, b);
    const dBC = calculateDistanceMeters(b, c);
    const dAC = calculateDistanceMeters(a, c);
    if (dAB <= 0.5 || dBC <= 0.5 || dAB >= 45 || dBC >= 45) return false;
    if (dAC >= 0.62 * (dAB + dBC)) return false;
    const cosLat = Math.cos((b[0] * Math.PI) / 180);
    const ax = (b[1] - a[1]) * cosLat;
    const ay = b[0] - a[0];
    const bx = (c[1] - b[1]) * cosLat;
    const by = c[0] - b[0];
    const dot = ax * bx + ay * by;
    const mag = Math.hypot(ax, ay) * Math.hypot(bx, by);
    return mag > 0 && dot / mag < -0.25;
};

export const pruneAcuteBacktrackSpikes = (coords) => {
    if (!Array.isArray(coords) || coords.length < 3) return coords || [];
    let current = coords.slice();
    for (let pass = 0; pass < 2; pass++) {
        const next = [current[0]];
        let removed = false;
        for (let i = 1; i < current.length - 1; i++) {
            if (isAcuteSpike(next[next.length - 1], current[i], current[i + 1])) {
                removed = true;
                continue;
            }
            next.push(current[i]);
        }
        next.push(current[current.length - 1]);
        current = next;
        if (!removed) break;
    }
    return current;
};

/**
 * Xu ly lo trinh bam sat mat duong thuc te va uon cong mem mai nhu app tai xe (Grab/Google Maps)
 * @param {Array<Object|Array>} rawPoints - Danh sach toa do goc tu API telemetry
 * @param {Object} snapOptions - Cac tuy chon cau hinh (token, callback tien trinh)
 * @returns {Promise<Array<[number, number]>>} - Danh sach toa do [lat, lon] da bam duong va uon cong
 */
export const snapRouteToRoads = async (rawPoints, snapOptions = {}) => {
    if (!rawPoints || rawPoints.length < 2) {
        return (rawPoints || []).map((point) => [
            point.lat ?? point[0],
            point.lon ?? point[1],
        ]);
    }

    // Buoc 1: Loc nhiễu dung yen, troi GPS trong nha va cac buoc nhay dot ngot
    const cleanedTelemetryPoints = filterStationaryAndJumps(rawPoints, 10, 160);
    if (cleanedTelemetryPoints.length < 2) {
        return cleanedTelemetryPoints.map((point) => [
            point.lat ?? point[0],
            point.lon ?? point[1],
        ]);
    }

    // Buoc 2: Don gian hoa quy dao bang RDP va Turning Angles
    // Nen 4,000+ diem xuong ~120-180 diem dinh hinh duong (giam 96% so diem ma 0 lam mat goc re)
    const simplifiedWaypoints = simplifyTrajectoryAdaptive(cleanedTelemetryPoints, {
        epsilonMeters: 6,
        minTurnAngleDeg: 10,
        maxGapMeters: 180,
    });

    const mapboxAccessToken = (
        snapOptions.mapboxToken ||
        process.env.NEXT_PUBLIC_MAPBOX_API_KEY ||
        ''
    ).trim();

    let roadMatchedCoordinates = null;

    if (mapboxAccessToken && simplifiedWaypoints.length >= 2) {
        try {
            roadMatchedCoordinates = await matchTrajectoryWithMapbox(
                simplifiedWaypoints,
                cleanedTelemetryPoints,
                mapboxAccessToken,
                snapOptions
            );
        } catch (matchingError) {
            console.warn('Mapbox map matching warning:', matchingError);
            roadMatchedCoordinates = null;
        }
    }

    if (typeof snapOptions.onProgress === 'function') {
        snapOptions.onProgress(100);
    }

    if (roadMatchedCoordinates && roadMatchedCoordinates.length >= 2) {
        return pruneAcuteBacktrackSpikes(roadMatchedCoordinates);
    }

    const fallbackCoordinates = cleanedTelemetryPoints.map((point) => [
        point.lat ?? point[0],
        point.lon ?? point[1],
    ]);
    const prunedFallback = pruneAcuteBacktrackSpikes(fallbackCoordinates);
    const smoothedFallback = smoothPolylineWithCatmullRom(prunedFallback, 8, 50);
    return smoothedFallback.length >= 2 ? smoothedFallback : prunedFallback;
};
