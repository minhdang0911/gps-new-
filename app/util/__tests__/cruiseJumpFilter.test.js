import { buildMapSample, calcTotalDistanceKm } from '../cruiseUtils';
import { filterStationaryAndJumps } from '../../lib/map/trajectorySimplifier';
import { snapRouteToRoads } from '../../lib/map/roadSnap';

describe('cruise sparse parked stops and road routing', () => {
    test('preserves sustained stationary stop > 500m away when GPS omitted intermediate frames', () => {
        const pts = [
            { lat: 10.754392, lon: 106.616966, spd: 0, velocityNum: 0, acc: 1, statusType: 'PARK' },
            ...Array.from({ length: 150 }, () => ({
                lat: 10.755937,
                lon: 106.612587,
                spd: 0,
                velocityNum: 0,
                acc: 1,
                statusType: 'PARK',
            })),
            ...Array.from({ length: 10 }, () => ({
                lat: 10.75455,
                lon: 106.6169,
                spd: 0,
                velocityNum: 0,
                acc: 1,
                statusType: 'PARK',
            })),
        ];

        const { points } = buildMapSample(pts, 3000, 15);
        expect(points.some((p) => Math.abs(p.lat - 10.755937) < 1e-4)).toBe(true);

        const cleaned = filterStationaryAndJumps(pts, 10, 160);
        expect(cleaned.some((p) => Math.abs(p.lat - 10.755937) < 1e-4)).toBe(true);
    });

    test('uses Mapbox cycling directions instead of crow-flies when sparse stops lack intermediate points', async () => {
        const routedRoad = [
            [10.754392, 106.616966],
            [10.75447, 106.61527],
            [10.755937, 106.612587],
            [10.75447, 106.61527],
            [10.75455, 106.6169],
        ];
        const origFetch = global.fetch;
        global.fetch = jest.fn(async (url) => {
            if (String(url).includes('/directions/v5/')) {
                return {
                    ok: true,
                    json: async () => ({
                        routes: [{ geometry: { coordinates: routedRoad.map(([lat, lon]) => [lon, lat]) } }],
                    }),
                };
            }
            return {
                ok: true,
                json: async () => ({
                    code: 'Ok',
                    matchings: [{ confidence: 0, distance: 100, geometry: { coordinates: [[106.616966, 10.754392], [106.612587, 10.755937]] } }],
                }),
            };
        });

        try {
            const pts = [
                { lat: 10.754392, lon: 106.616966, spd: 0, acc: 1 },
                ...Array.from({ length: 40 }, () => ({ lat: 10.755937, lon: 106.612587, spd: 0, acc: 1 })),
                ...Array.from({ length: 10 }, () => ({ lat: 10.75455, lon: 106.6169, spd: 0, acc: 1 })),
            ];
            const res = await snapRouteToRoads(pts, { mapboxToken: 'test-token' });
            expect(res).toEqual(routedRoad);
        } finally {
            global.fetch = origFetch;
        }
    });

    test('calcTotalDistanceKm ignores stationary GPS jitter while preserving real driving distance', () => {
        const parkedDrift = Array.from({ length: 100 }, (_, i) => ({
            lat: 10.8901 + (i % 2 === 0 ? 0.00005 : -0.00005),
            lon: 106.65265 + (i % 3 === 0 ? 0.00006 : -0.00004),
            spd: 0,
            velocityNum: 0,
        }));
        expect(calcTotalDistanceKm(parkedDrift)).toBe(0);

        const realDrive = [
            { lat: 10.8901, lon: 106.65265, spd: 25, velocityNum: 25 },
            { lat: 10.8946, lon: 106.65265, spd: 30, velocityNum: 30 },
            { lat: 10.8991, lon: 106.65265, spd: 28, velocityNum: 28 },
        ];
        expect(calcTotalDistanceKm(realDrive)).toBeCloseTo(1.0, 1);
    });
});
