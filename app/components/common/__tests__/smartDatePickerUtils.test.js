import {
    buildCalendarCells,
    buildQuickPresets,
    formatTriggerDisplay,
    getPickerLocale,
} from '../smartDatePickerUtils';

describe('smartDatePickerUtils', () => {
    test('returns localized labels for vi and en', () => {
        expect(getPickerLocale(false).today).toBe('Hôm nay');
        expect(getPickerLocale(false).weekdays).toEqual(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);
        expect(getPickerLocale(true).today).toBe('Today');
        expect(getPickerLocale(true).weekdays).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
    });

    test('builds 42 monday-first calendar cells and formats triggers cleanly', () => {
        const cells = buildCalendarCells(2026, 11);
        expect(cells).toHaveLength(42);
        expect(cells[0].dateKey).toBe('2026-11-30');
        expect(formatTriggerDisplay('2026-12-10', 'day', false)).toBe('10/12/2026');
        expect(formatTriggerDisplay('2027-06', 'month', false)).toBe('06/2027');
        expect(formatTriggerDisplay('2027-06', 'month', true)).toBe('Jun 2027');
        expect(formatTriggerDisplay('2027', 'year', false)).toBe('2027');
    });

    test('builds quick presets in vi and en for day, month, and year modes', () => {
        const ref = new Date(2026, 11, 2);
        const dayVi = buildQuickPresets('day', false, ref);
        const dayEn = buildQuickPresets('day', true, ref);
        expect(dayVi[0]).toEqual({ id: 'today', label: 'Hôm nay', hint: 'T4', key: '2026-12-02' });
        expect(dayEn[0]).toEqual({ id: 'today', label: 'Today', hint: 'Wed', key: '2026-12-02' });

        const monthVi = buildQuickPresets('month', false, ref);
        expect(monthVi[0].key).toBe('2026-12');
        expect(monthVi[1].key).toBe('2027-01');

        const yearEn = buildQuickPresets('year', true, ref);
        expect(yearEn[0].key).toBe('2026');
        expect(yearEn[1].key).toBe('2027');
    });
});
