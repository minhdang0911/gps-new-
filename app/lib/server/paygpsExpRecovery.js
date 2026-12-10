const RECOVERY_LADDER = [200, 50, 10, 1];
const RECOVERY_CONCURRENCY = 6;
const MAX_RECOVERY_CALLS = 250;
const FALLBACK_CACHE_TTL_MS = 30 * 60 * 1000;
const MONGO_DOC_ID = 'devices_exp_latest';

let memoryFallbackCache = null;

export function __resetPaygpsExpRecoveryForTests() {
    memoryFallbackCache = null;
}

export function dedupDevicesByImei(items = []) {
    const deduped = new Map();
    for (const item of items) {
        const imei = item?.imei ? String(item.imei).trim() : '';
        if (!imei) continue;
        deduped.set(imei, {
            imei,
            date_exp: item.date_exp || null,
            active: item.active ?? null,
        });
    }
    return Array.from(deduped.values());
}

function isFreshCacheEntry(entry, now = Date.now()) {
    return Boolean(
        entry
        && Array.isArray(entry.devices)
        && entry.devices.length > 0
        && Number.isFinite(entry.cachedAt)
        && now - entry.cachedAt < FALLBACK_CACHE_TTL_MS
    );
}

async function getSafePaygpsCollection() {
    if (process.env.NODE_ENV === 'test') return null;
    const { getPaygpsExpCollection } = await import('./mongodb');
    return getPaygpsExpCollection();
}

async function readFallbackCache() {
    const now = Date.now();
    if (isFreshCacheEntry(memoryFallbackCache, now)) {
        return memoryFallbackCache;
    }

    try {
        const collection = await getSafePaygpsCollection();
        if (!collection) return null;
        const doc = await collection.findOne({ _id: MONGO_DOC_ID });
        if (isFreshCacheEntry(doc, now)) {
            memoryFallbackCache = {
                configured: true,
                total: Number(doc.total || doc.devices.length) || 0,
                devices: doc.devices,
                partial: Boolean(doc.partial),
                cachedAt: doc.cachedAt,
            };
            return memoryFallbackCache;
        }
    } catch (err) {
        console.warn('[paygpsExpRecovery] Mongo cache read failed:', err?.message || err);
    }

    return null;
}

async function writeFallbackCache(result) {
    const cachedAt = Date.now();
    memoryFallbackCache = { ...result, cachedAt };

    try {
        const collection = await getSafePaygpsCollection();
        if (!collection) return;
        await collection.updateOne(
            { _id: MONGO_DOC_ID },
            {
                $set: {
                    total: result.total,
                    devices: result.devices,
                    partial: Boolean(result.partial),
                    cachedAt,
                },
            },
            { upsert: true }
        );
    } catch (err) {
        console.warn('[paygpsExpRecovery] Mongo cache write failed:', err?.message || err);
    }
}

/**
 * Recover valid PayGPS expiration records when the bulk `limit=200000` request fails with 500
 * due to malformed device rows on the PayGPS backend.
 * Uses MongoDB + memory cache (30m TTL) and adaptive page sizing (`200 -> 50 -> 10 -> 1`).
 */
export async function recoverPaygpsDevicesExp(fetchPageFn) {
    const cached = await readFallbackCache();
    if (cached) {
        return {
            configured: true,
            total: cached.total,
            devices: cached.devices,
            partial: cached.partial,
            fromCache: true,
        };
    }

    const collected = [];
    const seenRequests = new Set();
    let total = 0;
    let calls = 0;

    const fetchChunk = async (limit, page) => {
        const key = `${limit}:${page}`;
        if (seenRequests.has(key)) return { ok: true, devices: [] };
        if (calls >= MAX_RECOVERY_CALLS) return { ok: false, exhausted: true };
        seenRequests.add(key);
        calls += 1;

        const res = await fetchPageFn({ page, limit });
        if (!res.ok) return { ok: false, status: res.status };

        const data = await res.json();
        const devices = Array.isArray(data?.devices) ? data.devices : [];
        const reportedTotal = Number(data?.total ?? 0);
        if (reportedTotal > total) total = reportedTotal;
        return { ok: true, devices };
    };

    const recoverRange = async (startOffset, endOffset, ladderIdx) => {
        if (calls >= MAX_RECOVERY_CALLS || ladderIdx >= RECOVERY_LADDER.length) return;
        const limit = RECOVERY_LADDER[ladderIdx];
        const firstPage = Math.floor(startOffset / limit) + 1;
        const lastPage = Math.ceil(endOffset / limit);
        const pages = [];
        for (let p = firstPage; p <= lastPage; p += 1) pages.push(p);

        for (let i = 0; i < pages.length; i += RECOVERY_CONCURRENCY) {
            if (calls >= MAX_RECOVERY_CALLS) break;
            const batch = pages.slice(i, i + RECOVERY_CONCURRENCY);
            await Promise.all(batch.map(async (pageNum) => {
                const res = await fetchChunk(limit, pageNum);
                if (res.ok) {
                    collected.push(...res.devices);
                } else if (!res.exhausted && ladderIdx + 1 < RECOVERY_LADDER.length) {
                    const subStart = Math.max(startOffset, (pageNum - 1) * limit);
                    const subEnd = Math.min(endOffset, pageNum * limit);
                    await recoverRange(subStart, subEnd, ladderIdx + 1);
                }
            }));
        }
    };

    const head = await fetchChunk(RECOVERY_LADDER[0], 1);
    if (head.ok) {
        collected.push(...head.devices);
        if (total > RECOVERY_LADDER[0]) {
            await recoverRange(RECOVERY_LADDER[0], total, 1);
        }
    } else {
        for (const probeLimit of [50, 10, 1]) {
            const probe = await fetchChunk(probeLimit, 1);
            if (probe.ok) {
                collected.push(...probe.devices);
                break;
            }
        }
        if (total > 0) {
            await recoverRange(0, total, 1);
        }
    }

    const devices = dedupDevicesByImei(collected);
    if (devices.length === 0) {
        throw new Error('PAYGPS_FETCH_FAILED_500');
    }

    const result = {
        configured: true,
        total: total || devices.length,
        devices,
        partial: devices.length < total,
    };
    await writeFallbackCache(result);
    return result;
}
