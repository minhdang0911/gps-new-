import { calculateDistanceMeters } from './trajectorySimplifier.js';

const trajectoryMatchingCacheMap = new Map();
const MAXIMUM_CACHE_ENTRIES = 50;

export const buildTrajectoryCacheKey = (telemetryPoints) => {
    if (!telemetryPoints || telemetryPoints.length === 0) return '';
    const firstPoint = telemetryPoints[0];
    const middlePoint = telemetryPoints[Math.floor(telemetryPoints.length / 2)];
    const lastPoint = telemetryPoints[telemetryPoints.length - 1];

    const fLat = (firstPoint.lat ?? firstPoint[0] ?? 0).toFixed(5);
    const fLon = (firstPoint.lon ?? firstPoint[1] ?? 0).toFixed(5);
    const mLat = (middlePoint.lat ?? middlePoint[0] ?? 0).toFixed(5);
    const mLon = (middlePoint.lon ?? middlePoint[1] ?? 0).toFixed(5);
    const lLat = (lastPoint.lat ?? lastPoint[0] ?? 0).toFixed(5);
    const lLon = (lastPoint.lon ?? lastPoint[1] ?? 0).toFixed(5);

    return `${fLat}_${fLon}_${mLat}_${mLon}_${lLat}_${lLon}_${telemetryPoints.length}`;
};

const toLonLatQuery = (points) =>
    points
        .map((pt) => `${Number(pt.lon ?? pt[1] ?? 0).toFixed(6)},${Number(pt.lat ?? pt[0] ?? 0).toFixed(6)}`)
        .join(';');

const findNearestChronologicalIndex = (targetCoordinate, densePoints, minimumStartIndex = 0) => {
    if (!densePoints || densePoints.length === 0) return 0;
    const boundedStartIndex = Math.max(0, Math.min(minimumStartIndex, densePoints.length - 1));

    let optimalIndex = boundedStartIndex;
    let shortestDistanceMeters = Infinity;

    for (let i = boundedStartIndex; i < densePoints.length; i++) {
        const dist = calculateDistanceMeters(targetCoordinate, densePoints[i]);
        if (dist < shortestDistanceMeters) {
            shortestDistanceMeters = dist;
            optimalIndex = i;
            if (shortestDistanceMeters < 12) break;
        }
    }

    return optimalIndex;
};

const requestMapboxMatchingChunk = async (
    chunkPoints,
    mapboxAccessToken,
    routingProfile = 'cycling',
    matchingRadiusMeters = 32
) => {
    if (!mapboxAccessToken || !chunkPoints || chunkPoints.length < 2) return null;

    try {
        const coordinatesQueryString = toLonLatQuery(chunkPoints);
        const radiusQueryString = chunkPoints.map(() => String(matchingRadiusMeters)).join(';');
        const requestUrl = `https://api.mapbox.com/matching/v5/mapbox/${routingProfile}/${coordinatesQueryString}?geometries=geojson&overview=full&tidy=false&radiuses=${radiusQueryString}&access_token=${mapboxAccessToken}`;

        const abortController = new AbortController();
        const timeoutHandle = setTimeout(() => abortController.abort(), 4500);
        const response = await fetch(requestUrl, { signal: abortController.signal });
        clearTimeout(timeoutHandle);

        if (!response.ok) return null;
        const responseJson = await response.json();

        if (responseJson.code === 'Ok' && Array.isArray(responseJson.matchings) && responseJson.matchings.length > 0) {
            return responseJson.matchings;
        }
        return null;
    } catch (_) {
        return null;
    }
};

const requestMapboxDirectionsBridge = async (waypoints, mapboxAccessToken) => {
    if (!mapboxAccessToken || !waypoints || waypoints.length < 2 || waypoints.length > 25) return null;
    const query = toLonLatQuery(waypoints);

    for (const profile of ['cycling', 'driving']) {
        try {
            const url = `https://api.mapbox.com/directions/v5/mapbox/${profile}/${query}?geometries=geojson&overview=full&access_token=${mapboxAccessToken}`;
            const abortController = new AbortController();
            const timeoutHandle = setTimeout(() => abortController.abort(), 4500);
            const res = await fetch(url, { signal: abortController.signal });
            clearTimeout(timeoutHandle);
            if (!res.ok) continue;
            const json = await res.json();
            const coords = json?.routes?.[0]?.geometry?.coordinates;
            if (Array.isArray(coords) && coords.length >= 2) {
                return coords.map((c) => [c[1], c[0]]);
            }
        } catch (_) {}
    }
    return null;
};

const scoreMatchings = (matchings) => {
    if (!Array.isArray(matchings) || matchings.length === 0) return -1;
    let totalConf = 0;
    let totalDist = 0;
    for (let i = 0; i < matchings.length; i++) {
        totalConf += Number(matchings[i].confidence ?? 0);
        totalDist += Number(matchings[i].distance ?? 0);
    }
    const avgConf = totalConf / matchings.length;
    const splitPenalty = (matchings.length - 1) * 0.25;
    return avgConf - splitPenalty + Math.min(0.1, totalDist / 50000);
};

const buildGapBridgeCoords = async (startCoord, endCoord, denseSourcePoints, cursorRef, mapboxAccessToken) => {
    const gapM = calculateDistanceMeters(startCoord, endCoord);
    const currentCursor = cursorRef?.cursor || 0;
    const startIdx = findNearestChronologicalIndex(startCoord, denseSourcePoints, currentCursor);
    const endIdx = findNearestChronologicalIndex(endCoord, denseSourcePoints, startIdx);
    if (cursorRef) cursorRef.cursor = endIdx;

    const rawSegment = endIdx > startIdx
        ? denseSourcePoints.slice(startIdx, endIdx + 1).map((pt) => [pt.lat ?? pt[0], pt.lon ?? pt[1]])
        : [];

    if (gapM > 120 && gapM <= 15000 && rawSegment.length <= 3) {
        const routed = await requestMapboxDirectionsBridge([startCoord, endCoord], mapboxAccessToken);
        if (routed && routed.length >= 2) return routed;
    }

    return rawSegment.length >= 2 ? rawSegment : [startCoord, endCoord];
};

const stitchSubMatchings = async (subMatchings, denseSourcePoints, cursorRef, mapboxAccessToken) => {
    if (!subMatchings || subMatchings.length === 0) return [];
    const stitched = [];

    for (let matchIdx = 0; matchIdx < subMatchings.length; matchIdx++) {
        const rawCoords = subMatchings[matchIdx].geometry?.coordinates?.map((c) => [c[1], c[0]]) || [];
        if (rawCoords.length === 0) continue;

        if (stitched.length > 0) {
            const prevTail = stitched[stitched.length - 1];
            const currHead = rawCoords[0];
            const gapM = calculateDistanceMeters(prevTail, currHead);

            if (gapM > 15) {
                const bridge = await buildGapBridgeCoords(prevTail, currHead, denseSourcePoints, cursorRef, mapboxAccessToken);
                if (bridge.length >= 2) stitched.push(...bridge.slice(1, -1));
            }
        }

        if (stitched.length > 0) {
            const prevTail = stitched[stitched.length - 1];
            if (calculateDistanceMeters(prevTail, rawCoords[0]) < 1) {
                stitched.push(...rawCoords.slice(1));
            } else {
                stitched.push(...rawCoords);
            }
        } else {
            stitched.push(...rawCoords);
        }
    }

    return stitched;
};

const hasLargeSparseGap = (points) => {
    for (let i = 1; i < points.length; i++) {
        if (calculateDistanceMeters(points[i - 1], points[i]) > 140) return true;
    }
    return false;
};

export const matchTrajectoryWithMapbox = async (
    simplifiedWaypoints,
    denseSourcePoints,
    mapboxAccessToken,
    matchingOptions = {}
) => {
    if (!simplifiedWaypoints || simplifiedWaypoints.length < 2) {
        return (denseSourcePoints || []).map((pt) => [pt.lat ?? pt[0], pt.lon ?? pt[1]]);
    }

    const cacheIdentifier = buildTrajectoryCacheKey(simplifiedWaypoints);
    if (cacheIdentifier && trajectoryMatchingCacheMap.has(cacheIdentifier)) {
        return trajectoryMatchingCacheMap.get(cacheIdentifier);
    }

    const CHUNK_CAPACITY = 80;
    const waypointChunks = [];
    for (let chunkStart = 0; chunkStart < simplifiedWaypoints.length; chunkStart += CHUNK_CAPACITY - 1) {
        const singleChunk = simplifiedWaypoints.slice(chunkStart, chunkStart + CHUNK_CAPACITY);
        if (singleChunk.length >= 2) waypointChunks.push(singleChunk);
    }

    if (waypointChunks.length === 0) {
        return (denseSourcePoints || []).map((pt) => [pt.lat ?? pt[0], pt.lon ?? pt[1]]);
    }

    const matchedChunkResults = new Array(waypointChunks.length);
    let completedChunksCount = 0;

    const processChunk = async (chunkIndex) => {
        const currentChunk = waypointChunks[chunkIndex];
        const cursorTracker = { cursor: 0 };

        let subMatchings = await requestMapboxMatchingChunk(currentChunk, mapboxAccessToken, 'driving', 28);
        const drivingScore = scoreMatchings(subMatchings);

        if (!subMatchings || subMatchings.length > 1 || drivingScore < 0.2) {
            const cyclingMatchings = await requestMapboxMatchingChunk(currentChunk, mapboxAccessToken, 'cycling', 32);
            if (scoreMatchings(cyclingMatchings) >= drivingScore) {
                subMatchings = cyclingMatchings;
            }
        }

        if (currentChunk.length <= 15 && hasLargeSparseGap(currentChunk) && scoreMatchings(subMatchings) < 0.05) {
            const routed = await requestMapboxDirectionsBridge(currentChunk, mapboxAccessToken);
            if (routed && routed.length >= 2) {
                matchedChunkResults[chunkIndex] = routed;
            }
        }

        if (!matchedChunkResults[chunkIndex]) {
            if (subMatchings && subMatchings.length > 0) {
                matchedChunkResults[chunkIndex] = await stitchSubMatchings(
                    subMatchings,
                    denseSourcePoints,
                    cursorTracker,
                    mapboxAccessToken
                );
            } else {
                const firstPt = currentChunk[0];
                const lastPt = currentChunk[currentChunk.length - 1];
                matchedChunkResults[chunkIndex] = await buildGapBridgeCoords(
                    [firstPt.lat ?? firstPt[0], firstPt.lon ?? firstPt[1]],
                    [lastPt.lat ?? lastPt[0], lastPt.lon ?? lastPt[1]],
                    denseSourcePoints,
                    cursorTracker,
                    mapboxAccessToken
                );
            }
        }

        completedChunksCount++;
        if (typeof matchingOptions.onProgress === 'function') {
            matchingOptions.onProgress(Math.min(100, Math.round((completedChunksCount / waypointChunks.length) * 100)));
        }
    };

    await Promise.all(waypointChunks.map((_, idx) => processChunk(idx)));

    const completePolyline = [];
    const interChunkCursorTracker = { cursor: 0 };

    for (let chunkIdx = 0; chunkIdx < matchedChunkResults.length; chunkIdx++) {
        const chunkCoords = matchedChunkResults[chunkIdx];
        if (!chunkCoords || chunkCoords.length === 0) continue;

        if (completePolyline.length > 0) {
            const prevTail = completePolyline[completePolyline.length - 1];
            const currHead = chunkCoords[0];
            const gapM = calculateDistanceMeters(prevTail, currHead);

            if (gapM > 15) {
                const bridge = await buildGapBridgeCoords(prevTail, currHead, denseSourcePoints, interChunkCursorTracker, mapboxAccessToken);
                if (bridge.length >= 2) completePolyline.push(...bridge.slice(1, -1));
            } else if (gapM < 1) {
                completePolyline.push(...chunkCoords.slice(1));
                continue;
            }
        }
        completePolyline.push(...chunkCoords);
    }

    if (completePolyline.length >= 2 && cacheIdentifier) {
        if (trajectoryMatchingCacheMap.size >= MAXIMUM_CACHE_ENTRIES) {
            const oldestKey = trajectoryMatchingCacheMap.keys().next().value;
            trajectoryMatchingCacheMap.delete(oldestKey);
        }
        trajectoryMatchingCacheMap.set(cacheIdentifier, completePolyline);
    }

    return completePolyline.length >= 2
        ? completePolyline
        : (denseSourcePoints || []).map((pt) => [pt.lat ?? pt[0], pt.lon ?? pt[1]]);
};
