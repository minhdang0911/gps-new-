import {
    fetchPaygpsDevicesExp,
    __resetPaygpsExpClientForTests,
} from '../paygpsExpClient';

describe('paygpsExpClient', () => {
    let originalFetch;
    const origEnv = { ...process.env };

    beforeEach(() => {
        originalFetch = global.fetch;
        __resetPaygpsExpClientForTests();
        process.env.PAYGPS_API_URL = 'https://paygps.iky.vn';
        process.env.PAYGPS_AUTH_URL = 'https://gps-bms-tracking.iky.vn';
        process.env.PAYGPS_EXP_USERNAME = 'test_dexp';
        process.env.PAYGPS_EXP_PASSWORD = 'secret';
        process.env.PAYGPS_EXP_DEVICE = '123456789';
    });

    afterEach(() => {
        global.fetch = originalFetch;
        process.env = { ...origEnv };
        jest.clearAllMocks();
    });

    test('returns configured=false when credentials or url are missing', async () => {
        delete process.env.PAYGPS_EXP_USERNAME;
        expect(await fetchPaygpsDevicesExp()).toEqual({ configured: false, total: 0, devices: [] });

        process.env.PAYGPS_EXP_USERNAME = 'test_dexp';
        delete process.env.PAYGPS_API_URL;
        expect(await fetchPaygpsDevicesExp()).toEqual({ configured: false, total: 0, devices: [] });
    });

    test('logs in once with urlencoded payload and caches token across calls', async () => {
        const fetchMock = jest.fn(async (url, init) => {
            if (url === 'https://gps-bms-tracking.iky.vn/login') {
                expect(init.method).toBe('POST');
                expect(init.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({
                        accessToken: 'paygps-access-1',
                        refreshToken: 'paygps-refresh-1',
                    }),
                };
            }
            if (url.startsWith('https://paygps.iky.vn/paygps/devices-exp')) {
                expect(init.headers.Authorization).toBe('Bearer paygps-access-1');
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({
                        page: 1,
                        limit: 200000,
                        total: 1,
                        devices: [
                            { imei: '860056082990285', date_exp: '2027-06-08T03:15:46.862Z', active: 1 },
                        ],
                    }),
                };
            }
            return { ok: false, status: 500 };
        });
        global.fetch = fetchMock;

        const res1 = await fetchPaygpsDevicesExp();
        const res2 = await fetchPaygpsDevicesExp();

        expect(res1).toEqual({
            configured: true,
            total: 1,
            devices: [{ imei: '860056082990285', date_exp: '2027-06-08T03:15:46.862Z', active: 1 }],
        });
        expect(res2.devices).toHaveLength(1);
        expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    test('refreshes and retries when paygps rejects expired token', async () => {
        let expCalls = 0;
        const fetchMock = jest.fn(async (url, init) => {
            if (url === 'https://gps-bms-tracking.iky.vn/login') {
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({
                        accessToken: 'token-old',
                        refreshToken: 'refresh-1',
                    }),
                };
            }
            if (url === 'https://gps-bms-tracking.iky.vn/refresh') {
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({
                        accessToken: 'token-new',
                        refreshToken: 'refresh-2',
                    }),
                };
            }
            if (url.startsWith('https://paygps.iky.vn/paygps/devices-exp')) {
                expCalls += 1;
                if (expCalls === 1) {
                    return { ok: false, status: 404, json: async () => ({ error: 'Device not found 2' }) };
                }
                expect(init.headers.Authorization).toBe('Bearer token-new');
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({
                        page: 1,
                        limit: 200000,
                        total: 1,
                        devices: [{ imei: '111', date_exp: '2027-01-01T00:00:00.000Z', active: 1 }],
                    }),
                };
            }
            return { ok: false, status: 500 };
        });
        global.fetch = fetchMock;

        const res = await fetchPaygpsDevicesExp();
        expect(res.devices).toEqual([{ imei: '111', date_exp: '2027-01-01T00:00:00.000Z', active: 1 }]);
        expect(expCalls).toBe(2);
    });

    test('recovers valid devices via adaptive chunk ladder and caches fallback on 500', async () => {
        const allItems = Array.from({ length: 220 }, (_, i) => ({
            imei: `86000000000${String(i + 1).padStart(4, '0')}`,
            date_exp: '2027-12-11T00:00:00.000Z',
            active: 1,
        }));
        const brokenIndex = 207; // 208th record crashes PayGPS with 500

        const fetchMock = jest.fn(async (url) => {
            if (url === 'https://gps-bms-tracking.iky.vn/login') {
                return {
                    ok: true,
                    status: 200,
                    json: async () => ({ accessToken: 'tok-500', refreshToken: 'ref-500' }),
                };
            }
            const parsed = new URL(url);
            const limit = Number(parsed.searchParams.get('limit'));
            const page = Number(parsed.searchParams.get('page'));
            const start = (page - 1) * limit;
            const end = Math.min(allItems.length, start + limit);

            if (brokenIndex >= start && brokenIndex < end) {
                return {
                    ok: false,
                    status: 500,
                    json: async () => ({ error: "Cannot read properties of undefined (reading 'date_exp')" }),
                };
            }
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    page,
                    limit,
                    total: allItems.length,
                    devices: allItems.slice(start, end),
                }),
            };
        });
        global.fetch = fetchMock;

        const first = await fetchPaygpsDevicesExp();
        expect(first.configured).toBe(true);
        expect(first.total).toBe(220);
        expect(first.devices).toHaveLength(219);
        expect(first.devices.some((d) => d.imei === allItems[brokenIndex].imei)).toBe(false);

        const callsAfterFirst = fetchMock.mock.calls.length;
        const second = await fetchPaygpsDevicesExp();
        expect(second.devices).toHaveLength(219);
        expect(second.fromCache).toBe(true);
        expect(fetchMock).toHaveBeenCalledTimes(callsAfterFirst + 1); // only bulk probe once, 0 recovery re-scans
    });
});
