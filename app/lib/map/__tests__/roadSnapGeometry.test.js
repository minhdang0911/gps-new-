import { smoothPolylineWithCatmullRom } from '../catmullRomCurve';
import { filterStationaryAndJumps } from '../trajectorySimplifier';
import { pruneAcuteBacktrackSpikes, snapRouteToRoads } from '../roadSnap';

describe('roadSnap trajectory geometry accuracy', () => {
    test('does not bow or overshoot straight legs at a 90-degree intersection', () => {
        // Straight North along ~12B (100m), then sharp 90-degree East turn along ~21A (150m)
        const p0 = [10.7535, 106.6152];
        const corner = [10.7544, 106.6152];
        const p2 = [10.7544, 106.6166];

        const out = smoothPolylineWithCatmullRom([p0, corner, p2], 8, 50);

        expect(out[0]).toEqual(p0);
        expect(out[out.length - 1]).toEqual(p2);
        // Must contain the exact corner vertex and zero off-street overshoot
        expect(out.some(([lat, lon]) => Math.abs(lat - corner[0]) < 1e-6 && Math.abs(lon - corner[1]) < 1e-6)).toBe(true);
        out.forEach(([lat, lon]) => {
            expect(lat).toBeLessThanOrEqual(corner[0] + 1e-6);
            expect(lon).toBeGreaterThanOrEqual(p0[1] - 1e-6);
        });
    });

    test('preserves slow-moving turns (~1.7 km/h) when ignition is on', () => {
        const points = [
            { lat: 10.7540, lon: 106.6152, spd: 1.7, acc: 0 },
            { lat: 10.7542, lon: 106.6152, spd: 1.7, acc: 0 },
            { lat: 10.7544, lon: 106.6152, spd: 1.7, acc: 0 },
            { lat: 10.7544, lon: 106.6154, spd: 1.7, acc: 0 },
            { lat: 10.7544, lon: 106.6156, spd: 1.7, acc: 0 },
        ];

        const filtered = filterStationaryAndJumps(points, 10, 160);
        expect(filtered.length).toBeGreaterThanOrEqual(4);
        expect(filtered.some((p) => Math.abs(p.lat - 10.7544) < 1e-6 && Math.abs(p.lon - 106.6152) < 1e-6)).toBe(true);
    });

    test('returns Mapbox matched geometry untouched without Catmull-Rom warping', async () => {
        const matchedRoad = [
            [10.7535, 106.6152],
            [10.7544, 106.6152],
            [10.7544, 106.6168],
        ];
        const origFetch = global.fetch;
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                code: 'Ok',
                matchings: [
                    { geometry: { coordinates: matchedRoad.map(([lat, lon]) => [lon, lat]) } },
                ],
            }),
        });

        try {
            const raw = [
                { lat: 10.7535, lon: 106.6152, spd: 20, acc: 0 },
                { lat: 10.7544, lon: 106.6152, spd: 20, acc: 0 },
                { lat: 10.7544, lon: 106.6168, spd: 20, acc: 0 },
            ];
            const res = await snapRouteToRoads(raw, { mapboxToken: 'test-token' });
            expect(res).toEqual(matchedRoad);
        } finally {
            global.fetch = origFetch;
        }
    });

    test('prunes acute corner backtrack spikes while keeping normal 90-degree turns', () => {
        const withSpike = [
            [10.7550, 106.6140],
            [10.75515, 106.61412],
            [10.75518, 106.61392],
        ];
        expect(pruneAcuteBacktrackSpikes(withSpike)).toEqual([
            [10.7550, 106.6140],
            [10.75518, 106.61392],
        ]);

        const normalCorner = [
            [10.7542, 106.6152],
            [10.7544, 106.6152],
            [10.7544, 106.6154],
        ];
        expect(pruneAcuteBacktrackSpikes(normalCorner)).toEqual(normalCorner);
    });
});
