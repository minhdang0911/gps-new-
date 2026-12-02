const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SOON_DAYS_THRESHOLD = 30;

export function toLocalDateKey(value) {
    if (!value) return '';
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export function formatDateKeyVN(dateKey) {
    if (!dateKey || typeof dateKey !== 'string') return '—';
    const parts = dateKey.split('-');
    if (parts.length !== 3) return dateKey;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getPeriodKey(dateKey, groupBy = 'day') {
    if (!dateKey) return '';
    if (groupBy === 'year') return dateKey.slice(0, 4);
    if (groupBy === 'month') return dateKey.slice(0, 7);
    return dateKey;
}

export function inferGroupByKey(periodKey) {
    if (!periodKey) return 'day';
    if (periodKey.length === 4) return 'year';
    if (periodKey.length === 7) return 'month';
    return 'day';
}

export function formatPeriodLabel(periodKey, groupBy = inferGroupByKey(periodKey), isEn = false) {
    if (!periodKey) return '—';
    if (groupBy === 'year') return isEn ? `Year ${periodKey}` : `Năm ${periodKey}`;
    if (groupBy === 'month') {
        const [y, m] = periodKey.split('-');
        return isEn ? `${m}/${y}` : `Tháng ${m}/${y}`;
    }
    return formatDateKeyVN(periodKey);
}

export function matchesPeriodKey(dateKey, periodKey) {
    return Boolean(dateKey && periodKey && dateKey.startsWith(periodKey));
}

export function getExpirationStatus(dateExp, nowMs = Date.now()) {
    if (!dateExp) return { status: 'none', daysLeft: null };
    const expMs = new Date(dateExp).getTime();
    if (Number.isNaN(expMs)) return { status: 'none', daysLeft: null };
    const diff = expMs - nowMs;
    const daysLeft = Math.ceil(diff / MS_PER_DAY);
    if (diff <= 0) return { status: 'expired', daysLeft };
    if (daysLeft <= SOON_DAYS_THRESHOLD) return { status: 'soon', daysLeft };
    return { status: 'active', daysLeft };
}

export function summarizeExpirations(devices = [], nowMs = Date.now(), { groupBy = 'day', isEn = false } = {}) {
    const devicesWithExp = [];
    const groupsMap = new Map();
    let expiredCount = 0;
    let soonCount = 0;
    let activeCount = 0;

    for (const device of devices) {
        if (!device?.date_exp) continue;
        const dateKey = toLocalDateKey(device.date_exp);
        if (!dateKey) continue;

        const { status, daysLeft } = getExpirationStatus(device.date_exp, nowMs);
        if (status === 'expired') expiredCount += 1;
        else if (status === 'soon') soonCount += 1;
        else activeCount += 1;

        const item = {
            ...device,
            __expDateKey: dateKey,
            __expLabel: formatDateKeyVN(dateKey),
            __expStatus: status,
            __daysLeft: daysLeft,
        };
        devicesWithExp.push(item);

        const periodKey = getPeriodKey(dateKey, groupBy);
        if (!groupsMap.has(periodKey)) {
            groupsMap.set(periodKey, {
                dateKey: periodKey,
                label: formatPeriodLabel(periodKey, groupBy, isEn),
                count: 0,
                expired: 0,
                soon: 0,
                active: 0,
                daysLeft,
                maxDaysLeft: daysLeft,
            });
        }
        const group = groupsMap.get(periodKey);
        group.count += 1;
        if (daysLeft < group.daysLeft) group.daysLeft = daysLeft;
        if (daysLeft > group.maxDaysLeft) group.maxDaysLeft = daysLeft;
        if (status === 'expired') group.expired += 1;
        else if (status === 'soon') group.soon += 1;
        else group.active += 1;
    }

    const dateGroups = Array.from(groupsMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));

    return {
        devicesWithExp,
        total: devicesWithExp.length,
        expiredCount,
        soonCount,
        activeCount,
        dateGroups,
    };
}
