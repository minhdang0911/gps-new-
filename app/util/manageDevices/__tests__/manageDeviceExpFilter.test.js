import { applyManageDevicesExpiration } from '../manageDeviceExpFilter';

describe('applyManageDevicesExpiration', () => {
    const nowMs = new Date('2026-12-04T00:00:00Z').getTime();
    const rawDevices = [
        { _id: '1', imei: '111', date_exp: '2026-01-01T00:00:00Z' },
        { _id: '2', imei: '222' },
        { _id: '3', imei: '333' },
        { _id: '4', imei: '444', date_exp: '2026-01-24T00:00:00Z' },
        { _id: '5', imei: '555', date_exp: null },
    ];
    const expByImei = {
        '111': { date_exp: '2027-06-01T00:00:00Z', active: 1 },
        '222': { date_exp: '2026-12-15T00:00:00Z', active: 1 },
        '333': { date_exp: '2026-11-01T00:00:00Z', active: 0 },
    };

    test('prioritizes PayGPS expByImei over device.date_exp and falls back to device.date_exp when absent in PayGPS', () => {
        const res = applyManageDevicesExpiration({
            rawDevices,
            expByImei,
            expFilter: 'all',
            apiTotal: 607,
            nowMs,
        });
        expect(res.total).toBe(607);
        expect(res.devices[0].date_exp).toBe('2027-06-01T00:00:00Z');
        expect(res.devices[3].date_exp).toBe('2026-01-24T00:00:00Z');
        expect(res.devices[4].date_exp).toBeNull();
    });

    test('filters expired, soon, and active using PayGPS first then device.date_exp fallback', () => {
        expect(
            applyManageDevicesExpiration({ rawDevices, expByImei, expFilter: 'expired', nowMs }).devices.map((d) => d.imei),
        ).toEqual(['333', '444']);
        expect(
            applyManageDevicesExpiration({ rawDevices, expByImei, expFilter: 'soon', nowMs }).devices.map((d) => d.imei),
        ).toEqual(['222']);
        expect(
            applyManageDevicesExpiration({ rawDevices, expByImei, expFilter: 'active', nowMs }).devices.map((d) => d.imei),
        ).toEqual(['111']);
    });
});
