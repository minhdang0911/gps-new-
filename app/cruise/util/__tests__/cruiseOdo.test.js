import { calcOdoDistanceKm, parseValidMil, summarizeRouteOdo } from '../cruiseOdo';

describe('cruiseOdo', () => {
    test('parseValidMil ignores null, undefined, empty string, booleans, and negatives', () => {
        expect(parseValidMil(null)).toBeNull();
        expect(parseValidMil(undefined)).toBeNull();
        expect(parseValidMil('')).toBeNull();
        expect(parseValidMil(true)).toBeNull();
        expect(parseValidMil(-1)).toBeNull();
        expect(parseValidMil('not-a-number')).toBeNull();

        expect(parseValidMil(0)).toBe(0);
        expect(parseValidMil('0.82')).toBeCloseTo(0.82, 5);
        expect(parseValidMil(2209.62)).toBeCloseTo(2209.62, 5);
    });

    test('returns null when route is empty or has no valid mil readings', () => {
        expect(calcOdoDistanceKm([])).toBeNull();
        expect(calcOdoDistanceKm([{ mil: null }, { mil: undefined }, { mil: '' }])).toBeNull();
    });

    test('matches lastMil - firstMil for monotonic cumulative ODO', () => {
        const points = [
            { mil: 100.0, __timeMs: 1000 },
            { mil: 100.35, __timeMs: 61000 },
            { mil: 101.2, __timeMs: 121000 },
        ];
        expect(calcOdoDistanceKm(points)).toBeCloseTo(1.2, 5);
    });

    test('skips null/missing mil at route boundaries instead of treating null as 0', () => {
        const points = [
            { mil: null, __timeMs: 1000 },
            { mil: 12.5, __timeMs: 61000 },
            { mil: undefined, __timeMs: 121000 },
            { mil: 15.75, __timeMs: 181000 },
            { mil: null, __timeMs: 241000 },
        ];
        expect(calcOdoDistanceKm(points)).toBeCloseTo(3.25, 5);
    });

    test('accumulates distance across trip/device resets to 0 instead of returning 0', () => {
        const points = [
            { mil: 0, __timeMs: 0 },
            { mil: 0.82, __timeMs: 60_000 },
            { mil: 3.4, __timeMs: 300_000 },
            { mil: 0, __timeMs: 600_000 },
            { mil: 0, __timeMs: 900_000 },
            { mil: 1.2, __timeMs: 1_200_000 },
            { mil: 5.31, __timeMs: 1_500_000 },
            { mil: 0, __timeMs: 1_800_000 },
        ];
        expect(calcOdoDistanceKm(points)).toBeCloseTo(8.71, 5);
    });

    test('accumulates correctly when initial mil > final mil after a reset', () => {
        const points = [
            { mil: 5.2, __timeMs: 0 },
            { mil: 6.0, __timeMs: 60_000 },
            { mil: 0, __timeMs: 120_000 },
            { mil: 0.82, __timeMs: 180_000 },
        ];
        expect(calcOdoDistanceKm(points)).toBeCloseTo(1.62, 5);
    });

    test('ignores isolated transient 0 packet in large cumulative ODO', () => {
        const points = [
            { mil: 2209.0, __timeMs: 0 },
            { mil: 2209.5, __timeMs: 60_000 },
            { mil: 0, __timeMs: 120_000 },
            { mil: 2209.8, __timeMs: 180_000 },
            { mil: 2210.2, __timeMs: 240_000 },
        ];
        expect(calcOdoDistanceKm(points)).toBeCloseTo(1.2, 5);
    });

    test('ignores minor jitter dip without falsely resetting counter', () => {
        const points = [
            { mil: 10.0, __timeMs: 0 },
            { mil: 9.98, __timeMs: 60_000 },
            { mil: 10.4, __timeMs: 120_000 },
        ];
        expect(calcOdoDistanceKm(points)).toBeCloseTo(0.4, 5);
    });

    test('summarizeRouteOdo reports first/last valid indices and readings', () => {
        const points = [
            { mil: null },
            { mil: undefined },
            { mil: 0.82 },
            { mil: 0.82 },
            { mil: 1.45 },
            { mil: null },
        ];
        const summary = summarizeRouteOdo(points);
        expect(summary.firstIndex).toBe(2);
        expect(summary.lastIndex).toBe(4);
        expect(summary.firstMil).toBeCloseTo(0.82, 5);
        expect(summary.lastMil).toBeCloseTo(1.45, 5);
        expect(summary.validCount).toBe(3);
        expect(summary.totalCount).toBe(6);
        expect(summary.distanceKm).toBeCloseTo(0.63, 5);
    });
});
