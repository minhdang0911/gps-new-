import {
    buildVehicleSearchIndex,
    fastSearchVehicles,
    normalizeSearchText,
} from '../fastVehicleSearch';

describe('fastVehicleSearch', () => {
    const sampleDevices = [
        { imei: '860056082846263', license_plate: '50AE-869.97', driver: 'Tạ Huy Hùng' },
        { imei: '860056082844243', license_plate: '50AE-865.27', driver: 'Trần Văn Thìn' },
        { imei: '860056082990137', license_plate: '51G-123.45', driver: 'Nguyễn Đức Anh' },
        { imei: '860056082999999', license_plate: '59A-999.99', driver: 'Phạm Công Trung' },
    ];

    test('normalizes Vietnamese diacritics and đ accurately', () => {
        expect(normalizeSearchText('Nguyễn Đức Anh')).toBe('nguyen duc anh');
        expect(normalizeSearchText('Đà Nẵng 43A-123.45')).toBe('da nang 43a-123.45');
    });

    test('matches plates with or without punctuation and Vietnamese driver names without diacritics', () => {
        const index = buildVehicleSearchIndex(sampleDevices);

        expect(fastSearchVehicles(index, '50ae86997').map((d) => d.imei)).toEqual(['860056082846263']);
        expect(fastSearchVehicles(index, 'ta huy hung').map((d) => d.imei)).toEqual(['860056082846263']);
        expect(fastSearchVehicles(index, 'duc anh').map((d) => d.imei)).toEqual(['860056082990137']);
        expect(fastSearchVehicles(index, '860056082999999').map((d) => d.license_plate)).toEqual(['59A-999.99']);
    });

    test('ranks exact plate match before prefix or substring matches', () => {
        const devices = [
            { imei: '1', license_plate: '51A-12345', driver: 'A' },
            { imei: '2', license_plate: '50A-51A', driver: 'B' },
            { imei: '3', license_plate: '51A', driver: 'C' },
        ];
        const index = buildVehicleSearchIndex(devices);
        const results = fastSearchVehicles(index, '51a', 8);

        expect(results.map((d) => d.imei)).toEqual(['3', '1', '2']);
    });

    test('indexes and queries 50,000 vehicles cleanly within strict budget', () => {
        const fleet = new Array(50000);
        for (let i = 0; i < 50000; i++) {
            fleet[i] = {
                imei: `86005608${String(1000000 + i)}`,
                license_plate: `50A-${String(10000 + i)}`,
                driver: i === 49999 ? 'Nguyễn Văn Đặc Biệt' : `Tài xế ${i}`,
            };
        }

        const t0 = performance.now();
        const index = buildVehicleSearchIndex(fleet);
        const buildMs = performance.now() - t0;

        const t1 = performance.now();
        const plateHits = fastSearchVehicles(index, '50a59999', 8);
        const driverHits = fastSearchVehicles(index, 'dac biet', 8);
        const searchMs = performance.now() - t1;

        expect(plateHits[0].imei).toBe('860056081049999');
        expect(driverHits[0].imei).toBe('860056081049999');
        expect(buildMs).toBeLessThan(500);
        expect(searchMs).toBeLessThan(50);
    });
});
