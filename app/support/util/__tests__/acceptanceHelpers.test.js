import {
    buildAcceptanceData,
    buildAutoCheckedMap,
    computeAcceptanceChecks,
    extractDeviceSim,
    isValidImei,
    resolveBatteryStatusLabel,
} from '../acceptanceHelpers';

describe('acceptanceHelpers', () => {
    test('isValidImei validates 10-20 numeric digits', () => {
        expect(isValidImei('860056082845760')).toBe(true);
        expect(isValidImei(' 860056082845760 ')).toBe(true);
        expect(isValidImei('12345')).toBe(false);
        expect(isValidImei('86005608284576a')).toBe(false);
    });

    test('extractDeviceSim picks phone_number and fallback fields', () => {
        expect(extractDeviceSim({ phone_number: '0962081060' })).toBe('0962081060');
        expect(extractDeviceSim({ sim_phone_number: '0911222333' })).toBe('0911222333');
        expect(extractDeviceSim({}, { imsi: '452040001122' })).toBe('452040001122');
        expect(extractDeviceSim({})).toBe('');
    });

    test('resolveBatteryStatusLabel matches Monitor labels', () => {
        expect(resolveBatteryStatusLabel({ status: 'idle' }, 0, 'vi')).toBe('Chờ (Idle)');
        expect(resolveBatteryStatusLabel({ status: 'charging' }, 4.5, 'vi')).toBe('Đang sạc');
        expect(resolveBatteryStatusLabel({ status: 'idle' }, -3.2, 'vi')).toBe('Đang xả');
    });

    test('buildAcceptanceData maps speed like Monitor (vlp ?? spd ?? vgp) and battery fields', () => {
        const res = buildAcceptanceData(
            {
                imei: '860056082845760',
                device: {
                    _id: 'dev1',
                    imei: '860056082845760',
                    phone_number: '0962081060',
                    license_plate: '50AC-381.25',
                    user_id: { username: 'E26000453I' },
                    vehicle_category_id: { name: 'Dat Bike Quantum S2' },
                    device_category_id: { name: 'IKY GPS EV V1.1' },
                },
                lastCruise: {
                    fwr: '7.1.0.28',
                    lat: 10.765678,
                    lon: 106.696847,
                    vlp: 10,
                    spd: 9,
                    vgp: 8.35,
                    mil: 2209.62,
                    acc: 1,
                    updatedAt: new Date().toISOString(),
                },
                battery: {
                    vavg: 48,
                    cur: 0,
                    soc: 63,
                    soh: 100,
                    tavg: 22,
                    status: 'idle',
                    chc: 10,
                },
            },
            'vi',
        );

        expect(res.imei).toBe('860056082845760');
        expect(res.sim).toBe('0962081060');
        expect(res.plate).toBe('50AC-381.25');
        expect(res.customer).toBe('E26000453I');
        expect(res.speed).toBe(10);
        expect(res.voltage).toBe(48);
        expect(res.current).toBe(0);
        expect(res.temperature).toBe(22);
        expect(res.cycle).toBe(10);
        expect(res.batteryStatus).toBe('Chờ (Idle)');
    });

    test('buildAutoCheckedMap auto-ticks passing telemetry items and leaves idle charging unticked', () => {
        const diag = {
            imei: '860056082845760',
            device: { _id: '1' },
            lastCruise: { lat: 10.765, lon: 106.696, spd: 0, mil: 2209.62, updatedAt: new Date().toISOString() },
            battery: { voltage: 48, cur: 0, soc: 63, soh: 100, chc: 10, temperature: 22, status: 'idle' },
        };
        const acceptance = buildAcceptanceData(diag, 'vi');
        const checks = computeAcceptanceChecks(diag);
        const ticked = buildAutoCheckedMap(acceptance, checks);

        expect(ticked.c1).toBe(true);
        expect(ticked.c2).toBe(true);
        expect(ticked.d_odo).toBe(true);
        expect(ticked.d_volt).toBe(true);
        expect(ticked.d_soc).toBe(true);
        expect(ticked.d_soh).toBe(true);
        expect(ticked.d_cycle).toBe(true);
        expect(ticked.d_temp).toBe(true);
        expect(ticked.d_speed).toBe(false);
        expect(ticked.d_current).toBe(false);
        expect(ticked.d_status).toBe(false);
        expect(ticked.g1).toBe(true);
        expect(ticked.g4).toBe(true);
        expect(ticked.g7).toBe(true);
    });
});
