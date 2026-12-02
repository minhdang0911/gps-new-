const VI_LABELS = {
    monthsFull: ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'],
    monthsShort: ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'],
    weekdays: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
    weekdaysShort: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
    today: 'Hôm nay',
    thisMonth: 'Tháng này',
    thisYear: 'Năm nay',
    clear: 'Xóa ngày đã chọn',
};

const EN_LABELS = {
    monthsFull: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    weekdays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    today: 'Today',
    thisMonth: 'This month',
    thisYear: 'This year',
    clear: 'Clear selection',
};

export function getPickerLocale(isEn) {
    return isEn ? EN_LABELS : VI_LABELS;
}

export function formatDateToKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function formatMonthToKey(year, monthIndex) {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function addDays(base, days) {
    const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
    return next;
}

function addMonths(base, months) {
    return new Date(base.getFullYear(), base.getMonth() + months, 1);
}

function formatShortHint(date, isEn, locale) {
    if (isEn) {
        return `${date.getDate()} ${locale.monthsShort[date.getMonth()]}`;
    }
    return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function parseInitialViewDate(value, baseDate = new Date()) {
    if (!value) return { year: baseDate.getFullYear(), month: baseDate.getMonth() };
    const parts = String(value).split('-').map(Number);
    const year = Number.isFinite(parts[0]) && parts[0] > 1900 ? parts[0] : baseDate.getFullYear();
    const month = Number.isFinite(parts[1]) && parts[1] >= 1 && parts[1] <= 12 ? parts[1] - 1 : baseDate.getMonth();
    return { year, month };
}

export function buildCalendarCells(viewYear, viewMonth) {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const mondayOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(viewYear, viewMonth, 1 - mondayOffset);
    const cells = [];

    for (let i = 0; i < 42; i += 1) {
        const d = addDays(gridStart, i);
        cells.push({
            dateKey: formatDateToKey(d),
            day: d.getDate(),
            inMonth: d.getMonth() === viewMonth && d.getFullYear() === viewYear,
            dateObj: d,
        });
    }
    return cells;
}

export function buildQuickPresets(mode = 'day', isEn = false, baseDate = new Date()) {
    const locale = getPickerLocale(isEn);
    const today = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());

    if (mode === 'year') {
        const y = today.getFullYear();
        return [
            { id: 'this-year', label: isEn ? 'This year' : 'Năm nay', hint: String(y), key: String(y) },
            { id: 'next-year', label: isEn ? 'Next year' : 'Năm sau', hint: String(y + 1), key: String(y + 1) },
            { id: '2-years', label: isEn ? 'In 2 years' : '2 năm tới', hint: String(y + 2), key: String(y + 2) },
        ];
    }

    if (mode === 'month') {
        const specs = [
            { id: 'this-month', vi: 'Tháng này', en: 'This month', offset: 0 },
            { id: 'next-month', vi: 'Tháng sau', en: 'Next month', offset: 1 },
            { id: '3-months', vi: '3 tháng tới', en: 'In 3 months', offset: 3 },
            { id: '6-months', vi: '6 tháng tới', en: 'In 6 months', offset: 6 },
            { id: '12-months', vi: '1 năm tới', en: 'In 1 year', offset: 12 },
        ];
        return specs.map((s) => {
            const d = addMonths(today, s.offset);
            const key = formatMonthToKey(d.getFullYear(), d.getMonth());
            return {
                id: s.id,
                label: isEn ? s.en : s.vi,
                hint: `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`,
                key,
            };
        });
    }

    const tomorrow = addDays(today, 1);
    const daysToSat = (6 - today.getDay() + 7) % 7 || 7;
    const weekend = addDays(today, daysToSat);
    const daysToNextMon = (8 - today.getDay()) % 7 || 7;
    const nextWeek = addDays(today, daysToNextMon);
    const twoWeeks = addDays(today, 14);
    const fourWeeks = addDays(today, 28);
    const sixMonths = new Date(today.getFullYear(), today.getMonth() + 6, today.getDate());

    return [
        { id: 'today', label: locale.today, hint: locale.weekdaysShort[today.getDay()], key: formatDateToKey(today) },
        { id: 'tomorrow', label: isEn ? 'Tomorrow' : 'Ngày mai', hint: locale.weekdaysShort[tomorrow.getDay()], key: formatDateToKey(tomorrow) },
        { id: 'weekend', label: isEn ? 'This weekend' : 'Cuối tuần', hint: locale.weekdaysShort[weekend.getDay()], key: formatDateToKey(weekend) },
        { id: 'next-week', label: isEn ? 'Next week' : 'Tuần sau', hint: locale.weekdaysShort[nextWeek.getDay()], key: formatDateToKey(nextWeek) },
        { id: '2-weeks', label: isEn ? '2 weeks' : '2 tuần tới', hint: formatShortHint(twoWeeks, isEn, locale), key: formatDateToKey(twoWeeks) },
        { id: '4-weeks', label: isEn ? '4 weeks' : '4 tuần tới', hint: formatShortHint(fourWeeks, isEn, locale), key: formatDateToKey(fourWeeks) },
        { id: '6-months', label: isEn ? '6 months' : '6 tháng tới', hint: formatShortHint(sixMonths, isEn, locale), key: formatDateToKey(sixMonths) },
    ];
}

export function formatTriggerDisplay(value, mode = 'day', isEn = false) {
    if (!value) return '';
    if (mode === 'year') return String(value);
    if (mode === 'month') {
        const [y, m] = String(value).split('-');
        if (!y || !m) return value;
        const locale = getPickerLocale(isEn);
        return isEn ? `${locale.monthsShort[Number(m) - 1] || m} ${y}` : `${m}/${y}`;
    }
    const [y, m, d] = String(value).split('-');
    if (!y || !m || !d) return value;
    return `${d}/${m}/${y}`;
}
