// util/cruiseUtils.js
import { formatDateFromDevice } from './FormatDate';

// ===============================
// ⚙️ CONFIG
// ===============================
export const FETCH_PAGE_LIMIT = 1000;

// Map sampling (polyline + playback)
export const VISUAL_MAX_POINTS_ON_MAP = 3000;
export const MAP_MIN_SAMPLE_DIST_M = 15;

// Playback/UI perf
export const UI_FPS = 30;                            // 30 FPS — smooth marker movement
export const UI_THROTTLE_MS = Math.round(1000 / UI_FPS);
export const BASE_SPEED_MPS = 60;

// Segment config
export const MIN_EVENT_DURATION_SEC = 10;

// ===============================
// GPS utils
// ===============================
const EARTH_RADIUS_M = 6371000;
const toRad = (v) => (v * Math.PI) / 180;

export const distanceMeters = (a, b) => {
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);

    const sinLat = Math.sin(dLat / 2);
    const sinLon = Math.sin(dLon / 2);

    const aa = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
    const c = 2 * Math.atan2(Math.sqrt(aa), Math.sqrt(1 - aa));
    return EARTH_RADIUS_M * c;
};

export const calcTotalDistanceKm = (points) => {
    if (!points || points.length < 2) return 0;
    const cleaned = cleanGpsNoisePoints(points);
    if (cleaned.length < 2) return 0;

    let totalM = 0;
    for (let i = 1; i < cleaned.length; i++) {
        const a = cleaned[i - 1];
        const b = cleaned[i];
        if (typeof a?.lat !== 'number' || typeof a?.lon !== 'number') continue;
        if (typeof b?.lat !== 'number' || typeof b?.lon !== 'number') continue;

        const d = distanceMeters({ lat: a.lat, lon: a.lon }, { lat: b.lat, lon: b.lon });
        if (d > 0 && d < 2000) totalM += d;
    }
    return totalM / 1000;
};

// ===============================
// Bearing
// ===============================
export const getBearing = (lat1, lon1, lat2, lon2) => {
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

    let θ = Math.atan2(y, x);
    θ = (θ * 180) / Math.PI;
    return (θ + 360) % 360;
};

export const normalizeAngle = (a) => ((a % 360) + 360) % 360;

// ===============================
// 🧠 Map downsample
// ===============================

/**
 * Lọc noise điểm đứng yên (GPS drift starburst):
 * Gom các điểm liên tiếp có khoảng cách < STILL_THRESHOLD_M thành 1 điểm đại diện.
 * Điều này loại bỏ starburst pattern khi xe đậu/tắt máy.
 *
 * @param {Array} points - mảng GPS points [{lat, lon, ...}]
 * @param {number} stillThresholdM - ngưỡng "coi là đứng yên" (mét), default 15m
 * @returns {{ filtered: Array, rawIndices: Array<number> }}
 */
const isPointParked = (p) => p?.statusType === 'PARK' || Number(p?.acc) === 1;

const isPointStationary = (p) => {
    if (!p) return true;
    // acc === 1 hoặc statusType === 'PARK' là Tắt máy (PARK)
    if (isPointParked(p)) return true;
    const spd = Math.max(Number(p.spd ?? 0) || 0, Number(p.velocityNum ?? 0) || 0);
    return spd <= 2;
};

export const filterStationaryNoise = (points, stillThresholdM = 15) => {
    if (!points || points.length === 0) return { filtered: [], rawIndices: [] };
    const isValid = (p) => p && typeof p.lat === 'number' && typeof p.lon === 'number';

    const filtered = [];
    const rawIndices = [];

    let i = 0;
    while (i < points.length) {
        const p = points[i];
        if (!isValid(p)) { i++; continue; }

        const pMoving = !isPointStationary(p);

        if (!pMoving) {
            // Chế độ đứng yên / tắt máy: gom toàn bộ dao động GPS trong nhà (multipath 50-220m khi tắt máy)
            let j = i + 1;
            while (j < points.length) {
                const q = points[j];
                if (!isValid(q)) { j++; continue; }

                const qMoving = !isPointStationary(q);

                // Nếu xe thực sự mở máy và bắt đầu di chuyển → kết thúc cluster đỗ
                if (qMoving) break;

                const d = distanceMeters({ lat: p.lat, lon: p.lon }, { lat: q.lat, lon: q.lon });
                // Khi tắt máy (acc=1), sóng GPS trong phòng trọ/nhà ống dễ văng 80-220m qua bên kia đường rồi tự về
                const maxDrift = isPointParked(q) ? Math.max(220, stillThresholdM * 7) : stillThresholdM * 3.5;
                if (d > maxDrift) break;
                j++;
            }

            if (j - i > 1) {
                // Cluster đứng yên: chỉ giữ 1 điểm đại diện duy nhất
                filtered.push(points[i]);
                rawIndices.push(i);
                i = j;
            } else {
                filtered.push(p);
                rawIndices.push(i);
                i++;
            }
        } else {
            // Xe đang di chuyển: luôn giữ điểm
            filtered.push(p);
            rawIndices.push(i);
            i++;
        }
    }

    return { filtered, rawIndices };
};

/**
 * Loại bỏ GPS outlier dạng "nhảy xa rồi về" (GPS multipath, kể cả cụm 1-3 điểm nhảy sang mái nhà đối diện):
 * Pattern: A(ở gần) → B1..Bk(ở xa) → C(quay về gần A) → B1..Bk là nhiễu sóng GPS.
 */
const removeGpsJumps = (pts, maxJumpM = 60) => {
    if (!pts || pts.length < 2) return pts;
    const isValid = (p) => p && typeof p.lat === 'number' && typeof p.lon === 'number';

    const out = [pts[0]];
    let i = 1;

    while (i < pts.length - 1) {
        const prev = out[out.length - 1];
        const curr = pts[i];

        if (!isValid(curr)) { i++; continue; }
        if (!isValid(prev)) { out.push(curr); i++; continue; }

        const stationary = isPointStationary(curr);
        const dPrevCurr = distanceMeters(prev, curr);

        if (dPrevCurr > maxJumpM) {
            // Kiểm tra cửa sổ 1..6 điểm tiếp theo xem tọa độ có quay về gần prev không
            let returnedIdx = -1;
            const maxLookahead = stationary ? 6 : 2;
            for (let step = 1; step <= maxLookahead && i + step < pts.length; step++) {
                const cand = pts[i + step];
                if (!isValid(cand)) continue;
                const dPrevCand = distanceMeters(prev, cand);
                const ratio = stationary ? 0.8 : 0.45;
                if (dPrevCand < Math.min(dPrevCurr * ratio, maxJumpM * 1.1)) {
                    returnedIdx = i + step;
                    break;
                }
            }
            if (returnedIdx !== -1) {
                // Bỏ qua toàn bộ cụm điểm văng ảo i .. returnedIdx-1
                i = returnedIdx;
                continue;
            }
        }

        out.push(curr);
        i++;
    }

    // ✅ Kiểm tra điểm CUỐI: nếu nó cũng là outlier khi tắt máy/đứng yên thì bỏ qua
    const lastPoint = pts[pts.length - 1];
    if (isValid(lastPoint)) {
        const prevKept = out[out.length - 1];
        if (!isValid(prevKept) || !isPointStationary(lastPoint)) {
            out.push(lastPoint);
        } else {
            const dLast = distanceMeters(prevKept, lastPoint);
            if (dLast <= maxJumpM) {
                out.push(lastPoint);
            }
        }
    }

    return out;
};

/**
 * Clean GPS multipath jumps and stationary GPS drift clusters so both map sampling
 * and total distance exclude phantom mileage while the vehicle is parked.
 */
const cleanGpsNoisePoints = (rawPoints) => {
    if (!rawPoints || rawPoints.length === 0) return [];
    let stage = rawPoints.slice();
    for (let pass = 0; pass < 3; pass++) {
        const before = stage.length;
        stage = removeGpsJumps(stage, 45);
        if (stage.length === before) break;
    }
    const { filtered } = filterStationaryNoise(stage, 30);
    return filtered;
};

export const buildMapSample = (rawPoints, maxPoints = VISUAL_MAX_POINTS_ON_MAP, minDistM = MAP_MIN_SAMPLE_DIST_M) => {
    if (!rawPoints || rawPoints.length === 0) return { indices: [], points: [] };
    const isValid = (p) => p && typeof p.lat === 'number' && typeof p.lon === 'number';

    const noisyArr = cleanGpsNoisePoints(rawPoints);

    // Step 1: Down-sample theo kho\u1ea3ng c\u00e1ch minDistM
    const downsampled = [];
    let lastKept = null;
    for (const p of noisyArr) {
        if (!isValid(p)) continue;
        if (!lastKept) {
            downsampled.push(p);
            lastKept = p;
            continue;
        }
        const d = distanceMeters(lastKept, p);
        if (d >= minDistM) {
            downsampled.push(p);
            lastKept = p;
        }
    }
    // Luôn giữ điểm cuối hợp lệ (chỉ nếu chưa được giữ - không force nếu là outlier)
    const lastValidPt = [...noisyArr].reverse().find(isValid);
    if (lastValidPt && downsampled.length > 0 && downsampled[downsampled.length - 1] !== lastValidPt) {
        // Chỉ thêm nếu gần điểm trước (không phải outlier sót)
        const prevPt = downsampled[downsampled.length - 1];
        const dEnd = distanceMeters(prevPt, lastValidPt);
        if (dEnd < 100) {
            downsampled.push(lastValidPt);
        }
    }

    // Step 2: N\u1ebfu v\u1eabn qu\u00e1 nhi\u1ec1u \u0111i\u1ec3m \u2192 stride
    let finalPts = downsampled;
    if (finalPts.length > maxPoints) {
        const step = Math.ceil(finalPts.length / maxPoints);
        const strided = [];
        for (let i = 0; i < finalPts.length; i += step) strided.push(finalPts[i]);
        const last = finalPts[finalPts.length - 1];
        if (strided[strided.length - 1] !== last) strided.push(last);
        finalPts = strided;
    }

    // Step 3: Map v\u1ec1 rawPoints indices b\u1eb1ng object reference
    const rawIndexMap = new Map();
    rawPoints.forEach((p, i) => rawIndexMap.set(p, i));

    const indices = finalPts
        .map((p) => rawIndexMap.get(p))
        .filter((idx) => idx !== undefined);

    const points = indices.map((i) => rawPoints[i]);

    return { indices, points };
};


export const nearestRenderIndex = (renderToRaw, rawIdx) => {
    if (!renderToRaw || renderToRaw.length === 0) return -1;
    let lo = 0;
    let hi = renderToRaw.length - 1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const v = renderToRaw[mid];
        if (v === rawIdx) return mid;
        if (v < rawIdx) lo = mid + 1;
        else hi = mid - 1;
    }
    const a = Math.max(0, Math.min(renderToRaw.length - 1, lo));
    const b = Math.max(0, Math.min(renderToRaw.length - 1, lo - 1));
    return Math.abs(renderToRaw[a] - rawIdx) < Math.abs(renderToRaw[b] - rawIdx) ? a : b;
};

const isFiniteCoord = (v) => typeof v === 'number' && Number.isFinite(v);

const parseCoordPoint = (item) => {
    if (Array.isArray(item)) {
        const lat = Number(item[0]);
        const lon = Number(item[1]);
        return isFiniteCoord(lat) && isFiniteCoord(lon) ? { lat, lon } : null;
    }
    if (item && typeof item === 'object') {
        const lat = Number(item.lat);
        const lon = Number(item.lon);
        return isFiniteCoord(lat) && isFiniteCoord(lon) ? { lat, lon } : null;
    }
    return null;
};

const buildCumulativeMeters = (pts) => {
    const cum = new Array(pts.length).fill(0);
    for (let i = 1; i < pts.length; i++) {
        const d = distanceMeters(pts[i - 1], pts[i]);
        cum[i] = cum[i - 1] + (d > 0 && d < 5000 ? d : 0);
    }
    return cum;
};

/**
 * Xây dựng dữ liệu playback và chỉ số đồng bộ cho route đang vẽ trên bản đồ.
 * Đảm bảo line hiển thị, marker đầu/cuối, slider và icon di chuyển dùng chung 1 quỹ đạo.
 */
export const buildPlaybackRoute = (mapPoints = [], mapToRawIndices = [], snappedCoords = [], useSnapped = false) => {
    const validMap = [];
    for (let j = 0; j < mapPoints.length; j++) {
        const p = mapPoints[j];
        if (!isFiniteCoord(p?.lat) || !isFiniteCoord(p?.lon)) continue;
        validMap.push({
            lat: p.lat,
            lon: p.lon,
            velocity: p.velocity ?? p.spd ?? p.speed ?? 0,
            renderIdx: j,
            rawIdx: typeof mapToRawIndices[j] === 'number' ? mapToRawIndices[j] : j,
        });
    }

    const renderToPlayIdx = new Array(mapPoints.length).fill(0);

    if (!validMap.length) {
        return {
            points: [],
            coords: [],
            isSnapped: false,
            renderToPlayIdx,
            playToRenderIdx: [],
            playToRawIdx: [],
        };
    }

    // Chuẩn hóa snappedCoords khi bật chế độ bám đường
    let snapPts = [];
    if (useSnapped && Array.isArray(snappedCoords) && snappedCoords.length >= 2) {
        for (let i = 0; i < snappedCoords.length; i++) {
            const pt = parseCoordPoint(snappedCoords[i]);
            if (!pt) continue;
            const prev = snapPts[snapPts.length - 1];
            const isLast = i === snappedCoords.length - 1;
            if (!prev || isLast || distanceMeters(prev, pt) >= 0.05) {
                snapPts.push(pt);
            }
        }
        // Loại điểm cuối nếu trùng hệt điểm áp chót
        if (snapPts.length >= 3) {
            const last = snapPts[snapPts.length - 1];
            const prev = snapPts[snapPts.length - 2];
            if (distanceMeters(prev, last) < 0.05) snapPts.pop();
        }

        // Chia mịn các đoạn thẳng dài (mỗi ~8m) để mọi chấm xanh GPS đều chiếu vuông góc nằm trọn giữa tâm đường line
        if (snapPts.length >= 2) {
            let approxTotalM = 0;
            for (let i = 1; i < snapPts.length; i++) {
                approxTotalM += distanceMeters(snapPts[i - 1], snapPts[i]);
            }
            const targetStepM = Math.max(8, approxTotalM / 5000);
            const densified = [snapPts[0]];
            for (let i = 1; i < snapPts.length; i++) {
                const a = snapPts[i - 1];
                const b = snapPts[i];
                const segLen = distanceMeters(a, b);
                if (segLen > targetStepM * 1.25) {
                    const steps = Math.min(200, Math.ceil(segLen / targetStepM));
                    for (let s = 1; s < steps; s++) {
                        const t = s / steps;
                        densified.push({
                            lat: a.lat + (b.lat - a.lat) * t,
                            lon: a.lon + (b.lon - a.lon) * t,
                        });
                    }
                }
                densified.push(b);
            }
            snapPts = densified;
        }
    }

    if (snapPts.length < 2) {
        const points = validMap.map(({ lat, lon, velocity }) => ({ lat, lon, velocity }));
        const coords = validMap.map(({ lat, lon }) => [lat, lon]);
        const playToRenderIdx = validMap.map((m) => m.renderIdx);
        const playToRawIdx = validMap.map((m) => m.rawIdx);

        let lastPlay = 0;
        let ptr = 0;
        for (let j = 0; j < mapPoints.length; j++) {
            if (ptr < validMap.length && validMap[ptr].renderIdx === j) {
                lastPlay = ptr;
                ptr++;
            }
            renderToPlayIdx[j] = lastPlay;
        }

        return { points, coords, isSnapped: false, renderToPlayIdx, playToRenderIdx, playToRawIdx };
    }

    const cumSnapM = buildCumulativeMeters(snapPts);
    const totalSnapM = cumSnapM[cumSnapM.length - 1] || 0;
    const cumMapM = buildCumulativeMeters(validMap);
    const totalMapM = cumMapM[cumMapM.length - 1] || 0;

    const M = snapPts.length;
    const N = validMap.length;
    const validPlayIdx = new Array(N).fill(0);

    // Điểm đầu và cuối khớp với đầu/cuối polyline bám đường
    validPlayIdx[0] = 0;
    validPlayIdx[N - 1] = M - 1;

    for (let i = 1; i < N - 1; i++) {
        const prevK = validPlayIdx[i - 1];
        const dStep = distanceMeters(validMap[i - 1], validMap[i]);
        const maxAdvanceM = Math.max(250, dStep * 2.8);

        let bestK = prevK;
        let bestDist = Infinity;

        for (let k = prevK; k < M; k++) {
            if (k > prevK && cumSnapM[k] - cumSnapM[prevK] > maxAdvanceM) break;
            const d = distanceMeters(validMap[i], snapPts[k]);
            if (d < bestDist - 0.1) {
                bestDist = d;
                bestK = k;
            }
        }

        // Fallback theo tỉ lệ quãng đường nếu đoạn routing vòng xa hơn giới hạn cửa sổ cục bộ
        if (bestDist > 120) {
            const fracI = totalMapM > 0 ? cumMapM[i] / totalMapM : i / Math.max(1, N - 1);
            let bandBestK = bestK;
            let bandBestDist = bestDist;

            for (let k = prevK; k < M; k++) {
                const fracK = totalSnapM > 0 ? cumSnapM[k] / totalSnapM : k / Math.max(1, M - 1);
                if (fracK < fracI - 0.15) continue;
                if (fracK > fracI + 0.15) break;
                const d = distanceMeters(validMap[i], snapPts[k]);
                if (d < bandBestDist - 0.1) {
                    bandBestDist = d;
                    bandBestK = k;
                }
            }
            bestK = bandBestK;
        }

        validPlayIdx[i] = bestK;
    }

    const playToRenderIdx = new Array(M).fill(validMap[0].renderIdx);
    const playToRawIdx = new Array(M).fill(validMap[0].rawIdx);

    for (let i = 0; i < N - 1; i++) {
        const kA = validPlayIdx[i];
        const kB = validPlayIdx[i + 1];
        if (kB <= kA) continue;

        const spanM = cumSnapM[kB] - cumSnapM[kA];
        for (let k = kA; k < kB; k++) {
            const u = spanM > 0 ? (cumSnapM[k] - cumSnapM[kA]) / spanM : (k - kA) / (kB - kA);
            playToRenderIdx[k] = u < 0.5 ? validMap[i].renderIdx : validMap[i + 1].renderIdx;
            playToRawIdx[k] = Math.round(validMap[i].rawIdx + u * (validMap[i + 1].rawIdx - validMap[i].rawIdx));
        }
    }

    for (let k = validPlayIdx[N - 1]; k < M; k++) {
        playToRenderIdx[k] = validMap[N - 1].renderIdx;
        playToRawIdx[k] = validMap[N - 1].rawIdx;
    }

    let lastPlay = validPlayIdx[0];
    let ptr = 0;
    for (let j = 0; j < mapPoints.length; j++) {
        if (ptr < N && validMap[ptr].renderIdx === j) {
            lastPlay = validPlayIdx[ptr];
            ptr++;
        }
        renderToPlayIdx[j] = lastPlay;
    }

    return {
        points: snapPts,
        coords: snapPts.map((pt) => [pt.lat, pt.lon]),
        isSnapped: true,
        renderToPlayIdx,
        playToRenderIdx,
        playToRawIdx,
    };
};

// ===============================
// ✅ Popup text
// ===============================
export const popupText = (isEn) => ({
    licensePlate: isEn ? 'License plate' : 'Biển số xe',
    vehicleType: isEn ? 'Vehicle type' : 'Loại xe',
    manufacturer: isEn ? 'Manufacturer' : 'Hãng',
    time: isEn ? 'Time' : 'Thời điểm',
    currentLocation: isEn ? 'Current location' : 'Vị trí hiện tại',
    coordinate: isEn ? 'Coordinates' : 'Tọa độ',
    machineStatus: isEn ? 'Engine status' : 'Trạng thái máy',
    vehicleStatus: isEn ? 'Vehicle status' : 'Trạng thái xe',
    speed: isEn ? 'Speed' : 'Vận tốc',

    engineOn: isEn ? 'Engine on' : 'Mở máy',
    engineOff: isEn ? 'Engine off' : 'Tắt máy',

    vehicleRunning: isEn ? 'Running' : 'Xe đang chạy',
    vehicleStopped: isEn ? 'Stopped' : 'Xe dừng',
    vehicleParking: isEn ? 'Parked' : 'Xe đỗ',

    loadingAddress: isEn ? 'Fetching address...' : 'Đang lấy địa chỉ...',
});


export const isDatBikeDevice = (device) => {
    if (!device) return false;
    const vName = (device?.vehicle_category_id?.name || '').toLowerCase();
    const vModel = (device?.vehicle_category_id?.model || '').toLowerCase();
    return vName.includes('dat bike') || vName.includes('datbike') || vModel.includes('quantum');
};

export const DAT_BIKE_STATE_ENUM = {
    0: { key: 'OFF', vi: 'Tắt nguồn (OFF)', en: 'Power off (OFF)', isEngineOn: false, isMoving: false },
    1: { key: 'STAND_BY', vi: 'Chế độ chờ (STAND_BY)', en: 'Standby (STAND_BY)', isEngineOn: true, isMoving: false },
    2: { key: 'PARKING', vi: 'Chế độ Parking (P)', en: 'Parking mode (P)', isEngineOn: true, isMoving: false },
    3: { key: 'DRIVE', vi: 'Chế độ Driving (D)', en: 'Driving mode (D)', isEngineOn: true, isMoving: true },
    4: { key: 'SUPER', vi: 'Chế độ Super (S)', en: 'Super mode (S)', isEngineOn: true, isMoving: true },
    5: { key: 'CRUISE_CONTROL', vi: 'Cruise Control (Giữ ga tự động)', en: 'Cruise Control', isEngineOn: true, isMoving: true },
    6: { key: 'REVERSE', vi: 'Chế độ lùi (R)', en: 'Reverse mode (R)', isEngineOn: true, isMoving: true },
    7: { key: 'LOCK', vi: 'Khóa xe (LOCK)', en: 'Locked (LOCK)', isEngineOn: false, isMoving: false },
    8: { key: 'TURTLE', vi: 'Chế độ Rùa (Turtle)', en: 'Turtle mode (Turtle)', isEngineOn: true, isMoving: true },
};

export const getDatBikeStateInfo = (rawState, isEn = false) => {
    if (rawState === null || rawState === undefined || rawState === '') return null;
    let code = rawState;
    if (typeof rawState === 'string') {
        const upper = rawState.trim().toUpperCase();
        const strMap = {
            OFF: 0,
            STAND_BY: 1,
            STANDBY: 1,
            PARKING: 2,
            DRIVE: 3,
            SUPER: 4,
            CRUISE_CONTROL: 5,
            CRUISE: 5,
            REVERSE: 6,
            LOCK: 7,
            TURTLE: 8,
        };
        if (upper in strMap) {
            code = strMap[upper];
        } else {
            const num = Number(rawState);
            if (!Number.isNaN(num)) code = num;
        }
    }
    const numCode = Number(code);
    const item = DAT_BIKE_STATE_ENUM[numCode];
    if (!item) return null;
    return {
        ...item,
        label: isEn ? item.en : item.vi,
    };
};

 
export const toNum = (v) => {
    if (v === null || v === undefined || v === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
};

export const getStatusType = ({ acc, spd, onl, ste, state }) => {
    const rawState = onl ?? ste ?? state;
    const datBikeState = getDatBikeStateInfo(rawState);
    if (datBikeState) {
        if (!datBikeState.isEngineOn) return 'PARK';
        if (datBikeState.isMoving) return 'RUN';
        return 'STOP';
    }

    const accNum = toNum(acc);
    const speed = toNum(spd) ?? 0;
    if (accNum === 1) return 'PARK';
    if (speed > 0) return 'RUN';
    return 'STOP';
};

export const buildStatusHard = ({ acc, spd, onl, ste, state }, isEn) => {
    const t = popupText(isEn);
    const rawState = onl ?? ste ?? state;
    const datBikeState = getDatBikeStateInfo(rawState, isEn);
    const speed = toNum(spd) ?? 0;

    if (datBikeState) {
        return {
            machineStatus: datBikeState.isEngineOn ? t.engineOn : t.engineOff,
            vehicleStatus: datBikeState.label,
            speedText: `${speed} km/h`,
            speedNum: speed,
            type: datBikeState.isMoving && speed > 0 ? 'RUN' : datBikeState.isEngineOn ? 'STOP' : 'PARK',
        };
    }

    const accNum = toNum(acc);

    if (accNum === 1) {
        return {
            machineStatus: t.engineOff,
            vehicleStatus: t.vehicleParking,
            speedText: `${speed} km/h`,
            speedNum: speed,
            type: 'PARK',
        };
    }

    if (speed > 0) {
        return {
            machineStatus: t.engineOn,
            vehicleStatus: t.vehicleRunning,
            speedText: `${speed} km/h`,
            speedNum: speed,
            type: 'RUN',
        };
    }

    return {
        machineStatus: t.engineOn,
        vehicleStatus: t.vehicleStopped,
        speedText: '0 km/h',
        speedNum: 0,
        type: 'STOP',
    };
};

// ===============================
// ✅ TIME PARSE (FIX TIM YYMMDDHHmmss)
// tim: "260112080402" => 2026-01-12 08:04:02 (local)
// ===============================
export const parseTimYYMMDDHHmmssToMs = (tim) => {
    if (!tim) return NaN;
    const s = String(tim).trim();
    if (!/^\d{12}$/.test(s)) return NaN;

    const yy = Number(s.slice(0, 2));
    const MM = Number(s.slice(2, 4));
    const dd = Number(s.slice(4, 6));
    const HH = Number(s.slice(6, 8));
    const mm = Number(s.slice(8, 10));
    const ss = Number(s.slice(10, 12));
    const year = 2000 + yy;

    return new Date(year, MM - 1, dd, HH, mm, ss).getTime();
};

export const parseDeviceTimeMs = (s) => {
    if (!s) return NaN;
    const str = String(s).trim();

    // tim dạng YYMMDDHHmmss
    if (/^\d{12}$/.test(str)) {
        const ms = parseTimYYMMDDHHmmssToMs(str);
        return Number.isFinite(ms) ? ms : NaN;
    }

    // ISO
    if (str.includes('T')) {
        const ms = Date.parse(str);
        return Number.isFinite(ms) ? ms : NaN;
    }

    // "YYYY-MM-DD HH:mm:ss"
    const normalized = str.includes(' ') ? str.replace(' ', 'T') : str;
    const ms = Date.parse(normalized);
    return Number.isFinite(ms) ? ms : NaN;
};

export const safeTimeMs = (p) => {
    const ms1 = parseTimYYMMDDHHmmssToMs(p?.timRaw || p?.tim);
    if (Number.isFinite(ms1)) return ms1;

    const ms2 = parseDeviceTimeMs(p?.dateTime);
    if (Number.isFinite(ms2)) return ms2;

    const ms3 = Date.parse(p?.createdAt || p?.updatedAt || '');
    return Number.isFinite(ms3) ? ms3 : NaN;
};

export const formatDuration = (sec) => {
    const s = Math.max(0, Math.floor(sec));
    const hh = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    if (hh > 0) return `${hh} giờ ${mm} phút ${ss} giây`;
    if (mm > 0) return `${mm} phút ${ss} giây`;
    return `${ss} giây`;
};


export const buildPopupHtml = (p, isEn) => {
    const t = popupText(isEn);
    const status = buildStatusHard({ acc: p.acc, spd: p.spd ?? p.velocityNum ?? p.velocity }, isEn);

    return `
    <div class="iky-cruise-popup">
      <div><strong>${t.licensePlate}:</strong> ${p.licensePlate || '--'}</div>
      <div><strong>${t.vehicleType}:</strong> ${p.vehicleName || '--'}</div>
      <div><strong>${t.manufacturer}:</strong> ${p.manufacturer || '--'}</div>
      <div><strong>${t.time}:</strong> ${formatDateFromDevice(p.dateTime) || '--'}</div>
      <div><strong>${t.currentLocation}:</strong> ${p.address || t.loadingAddress}</div>
      <div><strong>${t.coordinate}:</strong> ${p.lat}, ${p.lon}</div>
      <div><strong>${t.machineStatus}:</strong> ${status.machineStatus}</div>
      <div><strong>${t.vehicleStatus}:</strong> ${status.vehicleStatus}</div>
      <div><strong>${t.speed}:</strong> ${status.speedText}</div>
    </div>
  `;
};

export const toInputDateTime = (date) => {
    const tzOffset = date.getTimezoneOffset() * 60000;
    const localISO = new Date(date.getTime() - tzOffset).toISOString();
    return localISO.slice(0, 16);
};

export const toApiDateTime = (value) => {
    if (!value) return '';
    const [date, timeRaw] = value.split('T');
    if (!timeRaw) return date;
    const time = timeRaw.slice(0, 8);
    if (time.length === 5) return `${date} ${time}:00`;
    return `${date} ${time}`;
};
