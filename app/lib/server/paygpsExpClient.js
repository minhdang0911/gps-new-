import {
    dedupDevicesByImei,
    recoverPaygpsDevicesExp,
    __resetPaygpsExpRecoveryForTests,
} from './paygpsExpRecovery';

const REQUEST_TIMEOUT_MS = 25000;
const DEFAULT_PAGE_LIMIT = 200000;
const MAX_PAGINATION_PAGES = 50;

let tokenState = {
    accessToken: '',
    refreshToken: '',
};

let authInflightPromise = null;
let expInflightPromise = null;
let lastSuccessfulResult = null;

function getPaygpsConfig() {
    const paygpsBaseUrl = (process.env.PAYGPS_API_URL || '').trim().replace(/\/+$/, '');
    const authBaseUrl = (process.env.PAYGPS_AUTH_URL || process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
    const username = (process.env.PAYGPS_EXP_USERNAME || '').trim();
    const password = process.env.PAYGPS_EXP_PASSWORD || '';
    const device = (process.env.PAYGPS_EXP_DEVICE || '').trim();

    return {
        paygpsBaseUrl,
        authBaseUrl,
        username,
        password,
        device,
        configured: Boolean(paygpsBaseUrl && authBaseUrl && username && password),
    };
}

export function isPaygpsConfigured() {
    return getPaygpsConfig().configured;
}

export function __resetPaygpsExpClientForTests() {
    tokenState = { accessToken: '', refreshToken: '' };
    authInflightPromise = null;
    expInflightPromise = null;
    lastSuccessfulResult = null;
    __resetPaygpsExpRecoveryForTests();
}

async function fetchWithTimeout(url, options = {}) {
    if (typeof AbortController === 'undefined') {
        return fetch(url, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

async function loginPaygpsAccount(config) {
    const body = new URLSearchParams({
        username: config.username,
        password: config.password,
        device: config.device,
    });

    const res = await fetchWithTimeout(`${config.authBaseUrl}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
    });

    if (!res.ok) {
        throw new Error(`PAYGPS_LOGIN_FAILED_${res.status}`);
    }

    const data = await res.json();
    if (!data?.accessToken) {
        throw new Error('PAYGPS_LOGIN_MISSING_TOKEN');
    }

    tokenState = {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken || '',
    };

    return tokenState.accessToken;
}

async function refreshOrReloginPaygpsAccount(config, { forceFreshLogin = false } = {}) {
    if (!forceFreshLogin && tokenState.refreshToken) {
        try {
            const res = await fetchWithTimeout(`${config.authBaseUrl}/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken: tokenState.refreshToken }),
            });
            if (res.ok) {
                const data = await res.json();
                if (data?.accessToken) {
                    tokenState = {
                        accessToken: data.accessToken,
                        refreshToken: data.refreshToken || tokenState.refreshToken,
                    };
                    return tokenState.accessToken;
                }
            }
        } catch {}
    }

    tokenState = { accessToken: '', refreshToken: '' };
    return loginPaygpsAccount(config);
}

async function ensurePaygpsAccessToken(config, { forceRefresh = false, forceFreshLogin = false } = {}) {
    if (!forceRefresh && !forceFreshLogin && tokenState.accessToken) {
        return tokenState.accessToken;
    }

    if (authInflightPromise) {
        return authInflightPromise;
    }

    authInflightPromise = (async () => {
        if (forceFreshLogin) {
            return refreshOrReloginPaygpsAccount(config, { forceFreshLogin: true });
        }
        if (forceRefresh) {
            return refreshOrReloginPaygpsAccount(config);
        }
        return loginPaygpsAccount(config);
    })();

    try {
        return await authInflightPromise;
    } finally {
        authInflightPromise = null;
    }
}

async function requestDevicesExpPage(config, accessToken, { page = 1, limit = DEFAULT_PAGE_LIMIT }) {
    const url = `${config.paygpsBaseUrl}/paygps/devices-exp?limit=${limit}&page=${page}`;
    return fetchWithTimeout(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
    });
}

function isTokenRejectedStatus(status) {
    return status === 401 || status === 403 || status === 404;
}

async function fetchPageWithRecovery(config, initialToken, { page, limit }) {
    let token = initialToken;
    let res = await requestDevicesExpPage(config, token, { page, limit });

    if (isTokenRejectedStatus(res.status)) {
        token = await ensurePaygpsAccessToken(config, { forceRefresh: true });
        res = await requestDevicesExpPage(config, token, { page, limit });
    }

    if (isTokenRejectedStatus(res.status)) {
        token = await ensurePaygpsAccessToken(config, { forceFreshLogin: true });
        res = await requestDevicesExpPage(config, token, { page, limit });
    }

    return { res, token };
}

async function executeFetchPaygpsDevicesExp(config, limit) {
    let token = await ensurePaygpsAccessToken(config);
    let { res, token: activeToken } = await fetchPageWithRecovery(config, token, { page: 1, limit });

    if (!res.ok) {
        if (res.status >= 500) {
            return recoverPaygpsDevicesExp(async ({ page, limit: chunkLimit }) => {
                const { res: chunkRes, token: nextToken } = await fetchPageWithRecovery(
                    config,
                    activeToken,
                    { page, limit: chunkLimit }
                );
                activeToken = nextToken;
                return chunkRes;
            });
        }
        throw new Error(`PAYGPS_FETCH_FAILED_${res.status}`);
    }

    const firstData = await res.json();
    const firstDevices = Array.isArray(firstData?.devices) ? firstData.devices : [];
    const total = Number(firstData?.total ?? firstDevices.length) || 0;
    const effectiveLimit = Number(firstData?.limit || limit) || DEFAULT_PAGE_LIMIT;

    const allDevices = [...firstDevices];
    if (total > allDevices.length && firstDevices.length > 0) {
        const totalPages = Math.min(Math.ceil(total / effectiveLimit), MAX_PAGINATION_PAGES);
        for (let startPage = 2; startPage <= totalPages; startPage += 4) {
            const batchPages = [];
            for (let p = startPage; p < startPage + 4 && p <= totalPages; p += 1) {
                batchPages.push(p);
            }
            const pageResults = await Promise.all(
                batchPages.map(async (pageNum) => {
                    const { res: pageRes } = await fetchPageWithRecovery(config, activeToken, {
                        page: pageNum,
                        limit: effectiveLimit,
                    });
                    if (!pageRes.ok) return [];
                    const pageJson = await pageRes.json();
                    return Array.isArray(pageJson?.devices) ? pageJson.devices : [];
                })
            );
            pageResults.forEach((items) => allDevices.push(...items));
        }
    }

    return {
        configured: true,
        total,
        devices: dedupDevicesByImei(allDevices),
    };
}

export async function fetchPaygpsDevicesExp({ limit = DEFAULT_PAGE_LIMIT } = {}) {
    const config = getPaygpsConfig();
    if (!config.configured) {
        return { configured: false, total: 0, devices: [] };
    }

    if (expInflightPromise) {
        return expInflightPromise;
    }

    expInflightPromise = (async () => {
        try {
            const result = await executeFetchPaygpsDevicesExp(config, limit);
            lastSuccessfulResult = result;
            return result;
        } catch (firstErr) {
            try {
                tokenState = { accessToken: '', refreshToken: '' };
                const retryResult = await executeFetchPaygpsDevicesExp(config, limit);
                lastSuccessfulResult = retryResult;
                return retryResult;
            } catch (retryErr) {
                if (lastSuccessfulResult) {
                    return { ...lastSuccessfulResult, stale: true };
                }
                throw retryErr || firstErr;
            }
        } finally {
            expInflightPromise = null;
        }
    })();

    return expInflightPromise;
}
