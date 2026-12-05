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

    test('buildExpiredExportColumns and buildSoonExportColumns format VI and EN columns', () => {
        const expColsVi = buildExpiredExportColumns(
            { driver: 'Vũ Duy Thành', phone_number: '0912345678', date_exp: '2026-11-05T00:00:00Z' },
            { daysLeft: -29 },
        );
        expect(expColsVi).toEqual({
            'Tài xế': 'Vũ Duy Thành',
            'Số điện thoại': '0912345678',
            'Ngày hết hạn': '05/11/2026',
            'Quá hạn (ngày)': 29,
        });

        const expColsEn = buildExpiredExportColumns(
            { driver: 'Vũ Duy Thành', phone_number: '0912345678', date_exp: '2026-11-05T00:00:00Z' },
            { daysLeft: -29 },
            true,
        );
        expect(expColsEn).toEqual({
            'Driver': 'Vũ Duy Thành',
            'Phone': '0912345678',
            'Expiration Date': '05/11/2026',
            'Overdue (days)': 29,
        });

        const soonColsEn = buildSoonExportColumns(
            { driver: 'Nguyen Van A', phone_number: '0988777666', date_exp: '2026-12-10T00:00:00Z' },
            { daysLeft: 6 },
            true,
        );
        expect(soonColsEn).toEqual({
            'Driver': 'Nguyen Van A',
            'Phone': '0988777666',
            'Expiration Date': '10/12/2026',
            'Days Left': 6,
        });
    });
});
