import {
    buildDeviceZoneRows,
    buildZoneStats,
    collectDeviceCoords,
    fitBoundsAvoidingPanel,
    isOnlineCruise,
} from '../overviewMapHelpers';

describe('overviewMapHelpers', () => {
    const recentIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const staleIso = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

    test('isOnlineCruise checks 24h freshness regardless of ignition acc state', () => {
        expect(isOnlineCruise({ updatedAt: recentIso, acc: 1 })).toBe(true);
        expect(isOnlineCruise({ updatedAt: staleIso, acc: 0 })).toBe(false);
        expect(isOnlineCruise(null)).toBe(false);
    });

    test('buildZoneStats counts online/offline consistently with top summary cards', () => {
        const groups = {
            tq1: {
                district: { id: 'tq1', name: 'TP Tuyên Quang' },
                items: [{ device: { imei: '1' }, cruise: { updatedAt: recentIso, acc: 1 } }],
            },
            sd1: {
                district: { id: 'sd1', name: 'Sơn Dương' },
                items: [
                    { device: { imei: '2' }, cruise: { updatedAt: recentIso, acc: 1 } },
                    { device: { imei: '3' }, cruise: { updatedAt: staleIso, acc: 0 } },
                ],
            },
        };

        const rows = buildZoneStats(groups, false);
        expect(rows).toEqual([
            { id: 'tq1', groupKey: 'tq1', name: 'TP Tuyên Quang', total: 1, online: 1, offline: 0 },
            { id: 'sd1', groupKey: 'sd1', name: 'Sơn Dương', total: 2, online: 1, offline: 1 },
        ]);
    });

    test('collectDeviceCoords filters invalid coordinates and fitBoundsAvoidingPanel pads left panel', () => {
        const coords = collectDeviceCoords(
            [{ imei: 'a' }, { imei: 'b' }, { imei: 'c' }],
            {
                a: { lat: 21.823, lon: 105.214 },
                b: { lat: 0, lon: 0 },
                c: { lat: 21.701, lon: 105.412 },
            }
        );
        expect(coords).toEqual([
            [21.823, 105.214],
            [21.701, 105.412],
        ]);

        const mapMock = { fitBounds: jest.fn(), setView: jest.fn() };
        expect(fitBoundsAvoidingPanel(mapMock, coords, { isMobile: false, maxZoom: 15.5 })).toBe(true);
        expect(mapMock.fitBounds).toHaveBeenCalledWith(coords, expect.objectContaining({
            paddingTopLeft: [268, 48],
            maxZoom: 15.5,
            animate: true,
        }));

        expect(fitBoundsAvoidingPanel(mapMock, [coords[0]], { singleZoom: 16 })).toBe(true);
        expect(mapMock.setView).toHaveBeenCalledWith(coords[0], 16, { animate: true });
    });

    test('buildDeviceZoneRows creates clickable device items with speed and online flags', () => {
        const rows = buildDeviceZoneRows(
            [{ _id: 'd1', imei: '860056082984882', license_plate: '22A-123.45' }],
            { '860056082984882': { lat: 21.8, lon: 105.2, spd: 32, acc: 0, updatedAt: recentIso } }
        );
        expect(rows[0]).toMatchObject({
            id: 'd1',
            name: '22A-123.45',
            imei: '860056082984882',
            isDevice: true,
            online: 1,
            offline: 0,
            moving: true,
            speed: 32,
            hasCoords: true,
        });
    });
});
