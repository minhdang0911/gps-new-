import { exportCruiseRouteOnlyExcel } from '../cruiseReportExcel';

const writtenWorkbooks = [];

jest.mock('xlsx-js-style', () => {
    const actual = jest.requireActual('xlsx-js-style');
    return {
        ...actual,
        writeFile: jest.fn((wb, fileName) => {
            writtenWorkbooks.push({ wb, fileName });
        }),
    };
});

describe('cruiseReportExcel ODO integration', () => {
    beforeEach(() => {
        writtenWorkbooks.length = 0;
    });

    const sampleRoute = [
        { lat: 10.8901, lon: 106.6526, spd: 20, acc: 0, dateTime: '261207080000', mil: 10.25 },
        { lat: 10.8946, lon: 106.6526, spd: 25, acc: 0, dateTime: '261207080500', mil: null },
        { lat: 10.8991, lon: 106.6526, spd: 22, acc: 0, dateTime: '261207081000', mil: 11.45 },
    ];

    const device = {
        license_plate: '50AB-589.28',
        imei: '860056082984882',
        vehicle_category_id: { name: 'Scooter' },
    };

    test('exports Vietnamese GPS & Odometer summary rows and ODO column', () => {
        exportCruiseRouteOnlyExcel({
            isEn: false,
            device,
            startText: '2026-12-07 08:00:00',
            endText: '2026-12-07 08:10:00',
            rawRouteData: sampleRoute,
            stats: { totalDistanceKm: 1.0, odoDistanceKm: 1.2 },
        });

        expect(writtenWorkbooks).toHaveLength(1);
        const ws = writtenWorkbooks[0].wb.Sheets['Lộ trình'];
        expect(ws.A5.v).toBe('Quãng đường (GPS)');
        expect(ws.B5.v).toBe('1.000 km');
        expect(ws.D5.v).toBe('Quãng đường (Đồng hồ xe)');
        expect(ws.E5.v).toBe('1.200 km');
        expect(ws.G8.v).toBe('Đồng hồ xe (km)');
        expect(ws.G9.v).toBeCloseTo(10.25, 5);
        expect(ws.G10.v).toBe('');
        expect(ws.G11.v).toBeCloseTo(11.45, 5);
    });

    test('exports English GPS & Odometer summary rows and ODO column with fallback calculation', () => {
        exportCruiseRouteOnlyExcel({
            isEn: true,
            device,
            startText: '2026-12-07 08:00:00',
            endText: '2026-12-07 08:10:00',
            rawRouteData: sampleRoute,
        });

        expect(writtenWorkbooks).toHaveLength(1);
        const ws = writtenWorkbooks[0].wb.Sheets.Route;
        expect(ws.A5.v).toBe('Distance (GPS)');
        expect(ws.D5.v).toBe('Distance (Odometer)');
        expect(ws.E5.v).toBe('1.200 km');
        expect(ws.G8.v).toBe('Odometer (km)');
        expect(ws.G9.v).toBeCloseTo(10.25, 5);
        expect(ws.G11.v).toBeCloseTo(11.45, 5);
    });
});
