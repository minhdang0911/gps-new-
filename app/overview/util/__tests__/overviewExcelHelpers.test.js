import {
    filterOverviewExportItems,
    buildExpiredExportColumns,
    buildSoonExportColumns,
} from '../overviewExcelHelpers';

describe('overviewExcelHelpers', () => {
    const nowMs = new Date('2026-12-04T00:00:00Z').getTime();

    const items = [
        { online: true, device: { imei: 'active', date_exp: '2027-04-23T00:00:00Z' } },
        { online: false, device: { imei: 'none', date_exp: null } },
        { online: false, device: { imei: 'exp-nov', date_exp: '2026-11-05T00:00:00Z' } },
        { online: true, device: { imei: 'exp-sep', date_exp: '2026-09-10T00:00:00Z' } },
        { online: true, device: { imei: 'soon-late', date_exp: '2026-12-28T00:00:00Z' } },
        { online: true, device: { imei: 'soon-early', date_exp: '2026-12-10T00:00:00Z' } },
    ];

    test('filterOverviewExportItems filters expired devices and sorts earliest expiration first', () => {
        const res = filterOverviewExportItems(items, 'expired', nowMs);
        expect(res.map((x) => x.device.imei)).toEqual(['exp-sep', 'exp-nov']);
    });

    test('filterOverviewExportItems filters soon devices (<=30d) and sorts soonest first', () => {
        const res = filterOverviewExportItems(items, 'soon', nowMs);
        expect(res.map((x) => x.device.imei)).toEqual(['soon-early', 'soon-late']);
    });

    test('buildExpiredExportColumns and buildSoonExportColumns format driver, phone, date, and day delta', () => {
        const expCols = buildExpiredExportColumns(
            { driver: 'Vũ Duy Thành', phone_number: '0912345678', date_exp: '2026-11-05T00:00:00Z' },
            { daysLeft: -29 },
        );
        expect(expCols).toEqual({
            'Tài xế': 'Vũ Duy Thành',
            'Số điện thoại': '0912345678',
            'Ngày hết hạn': '05/11/2026',
            'Quá hạn (ngày)': 29,
        });

        const soonCols = buildSoonExportColumns(
            { driver: 'Nguyễn Văn A', phone_number: '0988777666', date_exp: '2026-12-10T00:00:00Z' },
            { daysLeft: 6 },
        );
        expect(soonCols).toEqual({
            'Tài xế': 'Nguyễn Văn A',
            'Số điện thoại': '0988777666',
            'Ngày hết hạn': '10/12/2026',
            'Còn lại (ngày)': 6,
        });
    });
});
