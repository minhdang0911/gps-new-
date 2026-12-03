const NON_ASCII_RE = /[^\x00-\x7f]/;
const DIACRITIC_RE = /[\u0300-\u036f]/g;
const COMPACT_RE = /[\s.\-_/]/g;

export function normalizeSearchText(value) {
    if (value == null) return '';
    const raw = String(value).toLowerCase().trim();
    if (!raw) return '';
    if (!NON_ASCII_RE.test(raw)) return raw;
    return raw.normalize('NFD').replace(DIACRITIC_RE, '').replace(/đ/g, 'd');
}

function toCompact(text) {
    if (!text) return '';
    return text.indexOf(' ') >= 0 || text.indexOf('-') >= 0 || text.indexOf('.') >= 0 || text.indexOf('_') >= 0 || text.indexOf('/') >= 0
        ? text.replace(COMPACT_RE, '')
        : text;
}

export function buildVehicleSearchIndex(devices) {
    if (!Array.isArray(devices) || devices.length === 0) return [];
    const entries = new Array(devices.length);
    for (let i = 0; i < devices.length; i++) {
        const d = devices[i];
        const plate = normalizeSearchText(d?.license_plate);
        const plateCompact = toCompact(plate);
        const imei = normalizeSearchText(d?.imei);
        const driver = normalizeSearchText(d?.driver);
        entries[i] = {
            item: d,
            plate,
            plateCompact,
            imei,
            driver,
            blob: `${plate}\0${plateCompact}\0${imei}\0${driver}`,
        };
    }
    return entries;
}

function isSubsequence(haystack, needle) {
    if (!haystack || needle.length < 3) return false;
    let hi = 0;
    let ni = 0;
    while (hi < haystack.length && ni < needle.length) {
        if (haystack.charCodeAt(hi) === needle.charCodeAt(ni)) ni++;
        hi++;
    }
    return ni === needle.length;
}

function matchesAllTokens(blob, tokens) {
    for (let t = 0; t < tokens.length; t++) {
        if (!blob.includes(tokens[t])) return false;
    }
    return true;
}

export function fastSearchVehicles(index, query, limit = 8) {
    const q = normalizeSearchText(query);
    if (!q || !Array.isArray(index) || index.length === 0 || limit <= 0) return [];
    const qCompact = toCompact(q);
    const hasCompactDiff = Boolean(qCompact && qCompact !== q);
    const tokens = q.indexOf(' ') >= 0 ? q.split(/\s+/).filter(Boolean) : null;
    const isMultiToken = Boolean(tokens && tokens.length > 1);

    const exact = [];
    const prefix = [];
    const plateSub = [];
    const otherSub = [];

    for (let i = 0; i < index.length; i++) {
        const e = index[i];
        const blobHit = e.blob.includes(q) || (hasCompactDiff && e.blob.includes(qCompact));
        if (!blobHit) continue;

        if (e.plate === q || (hasCompactDiff && e.plateCompact === qCompact) || e.imei === q) {
            exact.push(e.item);
            if (exact.length >= limit) return exact.slice(0, limit);
            continue;
        }
        if (
            e.plate.startsWith(q) ||
            (hasCompactDiff && e.plateCompact.startsWith(qCompact)) ||
            e.imei.startsWith(q) ||
            e.driver.startsWith(q)
        ) {
            if (prefix.length < limit) prefix.push(e.item);
            continue;
        }
        if (e.plate.includes(q) || (hasCompactDiff && e.plateCompact.includes(qCompact))) {
            if (plateSub.length < limit) plateSub.push(e.item);
            continue;
        }
        if (otherSub.length < limit) {
            otherSub.push(e.item);
        }
    }

    const out = exact.concat(prefix, plateSub, otherSub);
    if (out.length > 0) {
        return out.slice(0, limit);
    }

    if (isMultiToken) {
        const tokenHits = [];
        for (let i = 0; i < index.length && tokenHits.length < limit; i++) {
            if (matchesAllTokens(index[i].blob, tokens)) {
                tokenHits.push(index[i].item);
            }
        }
        if (tokenHits.length > 0) return tokenHits;
    }

    if (qCompact.length < 3 || index.length > 5000) {
        return out;
    }

    for (let i = 0; i < index.length && out.length < limit; i++) {
        const e = index[i];
        if (isSubsequence(e.plateCompact, qCompact) || isSubsequence(e.driver, q)) {
            out.push(e.item);
        }
    }
    return out;
}
