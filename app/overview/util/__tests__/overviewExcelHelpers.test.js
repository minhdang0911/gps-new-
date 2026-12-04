import {
    filterOverviewExportItems,
    buildExpiredExportColumns,
} from '../overviewExcelHelpers';

describe('overviewExcelHelpers expired export', () => {
    const nowMs = new Date('2026-12-04T08:00:00Z').getTime();

    test('filters only expired devices and sorts oldest expiration first', () => {
        const items = [
            { online: true, device: { imei: 'active', date_exp: '2027-04-23T00:00:00Z' } },
            { online: false, device: { imei: 'none', date_exp: null } },
            { online: false, device: { imei: 'exp-nov', date_exp: '2026-11-05T00:00:00Z' } },
            { online: true, device: { imei: 'exp-sep', date_exp: '2026-09-10T00:00:00Z' } },
            { online: true, device: { imei: 'soon', date_exp: '2026-12-10T00:00:00Z' } },
        ];

        const res = filterOverviewExportItems(items, 'expired', nowMs);

        expect(res.map((x) => x.device.imei)).toEqual(['exp-sep', 'exp-nov']);
    });

    test('builds expired columns with driver, phone, date and overdue days', () => {
        const cols = buildExpiredExportColumns(
            { driver: 'Vũ Duy Thành', phone_number: '0912345678', date_exp: '2026-11-05T00:00:00Z' },
            { status: 'expired', daysLeft: -29 },
        );

        expect(cols).toEqual({
            'Tài xế': 'Vũ Duy Thành',
            'Số điện thoại': '0912345678',
            'Ngày hết hạn': '05/11/2026',
            'Quá hạn (ngày)': 29,
        });
    });
});
