import {
    toLocalDateKey,
    formatDateKeyVN,
    getExpirationStatus,
    summarizeExpirations,
} from '../expirationStats';

describe('expirationStats', () => {
    test('formats date keys and classifies expiration status', () => {
        const now = new Date('2026-12-02T00:00:00.000Z').getTime();
        expect(formatDateKeyVN('2026-02-02')).toBe('02/02/2026');
        expect(getExpirationStatus('2026-12-01T00:00:00.000Z', now).status).toBe('expired');
        expect(getExpirationStatus('2026-12-15T00:00:00.000Z', now).status).toBe('soon');
        expect(getExpirationStatus('2027-06-08T03:15:46.862Z', now).status).toBe('active');
    });

    test('summarizes and groups devices by local expiration date', () => {
        const now = new Date('2026-12-02T00:00:00.000Z').getTime();
        const devices = [
            { imei: '111', date_exp: null },
            { imei: '222', date_exp: '2027-06-08T03:15:46.862Z' },
            { imei: '333', date_exp: '2026-02-02T05:00:00.000Z' },
            { imei: '444', date_exp: '2026-02-02T09:00:00.000Z' },
        ];

        const summary = summarizeExpirations(devices, now);
        expect(summary.total).toBe(3);
        expect(summary.expiredCount).toBe(2);
        expect(summary.activeCount).toBe(1);

        const feb2Key = toLocalDateKey('2026-02-02T05:00:00.000Z');
        const feb2Group = summary.dateGroups.find((g) => g.dateKey === feb2Key);
        expect(feb2Group?.count).toBe(2);
    });
});
