import {
    getDeviceExpirationInfo,
    formatExpirationBadge,
    matchesDeviceExpirationFilter,
} from '../monitorExpiration';

describe('getDeviceExpirationInfo', () => {
    const nowMs = new Date('2026-12-03T12:00:00Z').getTime();

    test('returns isExpired=true and formatted label for past date_exp', () => {
        const device = { imei: ' 860056082990509 ' };
        const expByImei = {
            '860056082990509': { date_exp: '2026-11-05T00:00:00Z' },
        };

        const res = getDeviceExpirationInfo(device, expByImei, nowMs);

        expect(res.isExpired).toBe(true);
        expect(res.status).toBe('expired');
        expect(res.daysLeft).toBeLessThanOrEqual(0);
        expect(res.expDateLabel).toBe('05/11/2026');
    });

    test('returns isExpired=false for active or missing expiration devices', () => {
        const expByImei = {
            '111': { date_exp: '2027-04-23T00:00:00Z' },
        };

        expect(getDeviceExpirationInfo({ imei: '111' }, expByImei, nowMs).isExpired).toBe(false);
        expect(getDeviceExpirationInfo({ imei: '999' }, expByImei, nowMs).isExpired).toBe(false);
        expect(getDeviceExpirationInfo(null, expByImei, nowMs).isExpired).toBe(false);
    });

    test('formats sidebar expiration badge and returns null when missing', () => {
        expect(formatExpirationBadge(null, false, nowMs)).toBeNull();
        expect(formatExpirationBadge('2026-11-05T00:00:00Z', false, nowMs)).toEqual({
            status: 'expired',
            color: '#dc2626',
            text: '05/11/2026 (Đã hết hạn 28 ngày)',
        });
        expect(formatExpirationBadge('2026-12-10T12:00:00Z', false, nowMs)).toEqual({
            status: 'soon',
            color: '#d97706',
            text: '10/12/2026 (Còn 7 ngày)',
        });
    });

    test('filters devices cleanly by expiration category', () => {
        const expByImei = {
            'active-1': { date_exp: '2027-04-23T00:00:00Z' },
            'soon-1': { date_exp: '2026-12-10T12:00:00Z' },
            'exp-1': { date_exp: '2026-11-05T00:00:00Z' },
        };

        expect(matchesDeviceExpirationFilter({ imei: 'none-1' }, expByImei, 'all', nowMs)).toBe(true);
        expect(matchesDeviceExpirationFilter({ imei: 'active-1' }, expByImei, 'active', nowMs)).toBe(true);
        expect(matchesDeviceExpirationFilter({ imei: 'soon-1' }, expByImei, 'active', nowMs)).toBe(false);
        expect(matchesDeviceExpirationFilter({ imei: 'soon-1' }, expByImei, 'soon', nowMs)).toBe(true);
        expect(matchesDeviceExpirationFilter({ imei: 'exp-1' }, expByImei, 'expired', nowMs)).toBe(true);
        expect(matchesDeviceExpirationFilter({ imei: 'none-1' }, expByImei, 'expired', nowMs)).toBe(false);
    });
});
