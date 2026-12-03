import { buildMapSample } from '../cruiseUtils';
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
});
