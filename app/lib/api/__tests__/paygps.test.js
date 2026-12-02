import {
    getSharedPaygpsExpMap,
    buildPaygpsExpMap,
} from '../paygps';

describe('shared paygps expiration cache', () => {
    let originalFetch;

    beforeEach(() => {
        originalFetch = global.fetch;
        localStorage.clear();
        localStorage.setItem('accessToken', 'user-jwt-token');
    });

    afterEach(() => {
        global.fetch = originalFetch;
        jest.clearAllMocks();
    });

    test('shares single fetch between Monitor and Overview within TTL and supports force refresh', async () => {
        let calls = 0;
        global.fetch = jest.fn(async () => {
            calls += 1;
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    configured: true,
                    total: 1,
                    devices: [
                        { imei: '860056082990285', date_exp: '2027-06-08T03:15:46.862Z', active: 1 },
                    ],
                }),
            };
        });

        const first = await getSharedPaygpsExpMap();
        const second = await getSharedPaygpsExpMap();

        expect(first.configured).toBe(true);
        expect(first.map['860056082990285']?.date_exp).toBe('2027-06-08T03:15:46.862Z');
        expect(second.map['860056082990285']?.date_exp).toBe('2027-06-08T03:15:46.862Z');
        expect(calls).toBe(1);

        await getSharedPaygpsExpMap({ force: true });
        expect(calls).toBe(2);
    });

    test('buildPaygpsExpMap indexes devices by trimmed imei', () => {
        const map = buildPaygpsExpMap([{ imei: ' 123 ', date_exp: '2027-01-01', active: 1 }]);
        expect(map['123']).toEqual({ date_exp: '2027-01-01', active: 1 });
    });
});
