import { buildSpatialIndex } from '../../../lib/spatial/spatialIndex';
import { getCachedSpatialIndexSync } from '../../../lib/spatial/spatialLoader';
import { filterDevicesByRegion, resolvePointRegion } from '../overviewRegionFilter';

jest.mock('../../../lib/spatial/spatialLoader', () => ({
    getCachedSpatialIndexSync: jest.fn(),
    getOrLoadSpatialIndex: jest.fn(),
    getCachedRawGeoJsonSync: jest.fn(),
}));

describe('overviewRegionFilter polygon boundary classification', () => {
    const mockGeoJson = {
        type: 'FeatureCollection',
        features: [
            {
                type: 'Feature',
                properties: { ma_tinh: '79', ten_tinh: 'TP. Hồ Chí Minh', ma_huyen: '777', ten_huyen: 'Bình Tân', loai: 'Quận' },
                geometry: {
                    type: 'MultiPolygon',
                    coordinates: [[[[106.58, 10.72], [106.625, 10.72], [106.625, 10.81], [106.58, 10.81], [106.58, 10.72]]]],
                },
            },
            {
                type: 'Feature',
                properties: { ma_tinh: '79', ten_tinh: 'TP. Hồ Chí Minh', ma_huyen: '775', ten_huyen: '6', loai: 'Quận' },
                geometry: {
                    type: 'MultiPolygon',
                    coordinates: [[[[106.626, 10.73], [106.66, 10.73], [106.66, 10.76], [106.626, 10.76], [106.626, 10.73]]]],
                },
            },
        ],
    };

    const provinces = [
        { id: '79', full_name: 'Thành phố Hồ Chí Minh', latitude: '10.776', longitude: '106.700' },
    ];

    beforeEach(() => {
        const index = buildSpatialIndex(mockGeoJson);
        getCachedSpatialIndexSync.mockReturnValue(index);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    test('assigns Aeon Binh Tan point to Binh Tan (777) instead of closer District 6 centroid (775)', () => {
        // Centroid of District 6 is closer to (10.743, 106.612) than Binh Tan centroid,
        // but polygon boundaries accurately place it in Binh Tan (777).
        const districtList = [
            { id: '775', name: 'Quận 6', latitude: '10.7458', longitude: '106.6392' },
            { id: '777', name: 'Quận Bình Tân', latitude: '10.7703', longitude: '106.5996' },
        ];

        expect(resolvePointRegion(10.743, 106.612, provinces, districtList)).toEqual({
            provinceId: '79',
            districtId: '777',
        });
        expect(resolvePointRegion(10.746, 106.639, provinces, districtList)).toEqual({
            provinceId: '79',
            districtId: '775',
        });
    });

    test('filterDevicesByRegion isolates Binh Tan devices accurately even without esgoo districtCache', () => {
        const devices = [
            { _id: '1', imei: 'bt-1' },
            { _id: '2', imei: 'q6-1' },
        ];
        const cruiseByImei = {
            'bt-1': { lat: 10.743, lon: 106.612 },
            'q6-1': { lat: 10.746, lon: 106.639 },
        };
        const regionFilter = {
            checkedProvs: new Set(['79']),
            checkedDists: { '79': new Set(['777']) },
            districtCache: {},
        };

        const result = filterDevicesByRegion(devices, regionFilter, provinces, cruiseByImei);
        expect(result.map((d) => d.imei)).toEqual(['bt-1']);
    });
});
