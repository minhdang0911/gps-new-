import { getExpirationStatus, formatDateKeyVN, toLocalDateKey } from '../../overview/util/expirationStats';

export function getDeviceExpirationInfo(device, expByImei = {}, nowMs = Date.now()) {
    const imei = device?.imei ? String(device.imei).trim() : '';
    const entry = imei ? expByImei?.[imei] : null;
    const expDate = entry?.date_exp || device?.date_exp || null;
    const { status, daysLeft } = getExpirationStatus(expDate, nowMs);
    const expDateLabel = expDate ? formatDateKeyVN(toLocalDateKey(expDate)) : '';

    return {
        isExpired: status === 'expired',
        status,
        daysLeft,
        expDate,
        expDateLabel,
    };
}

export function formatExpirationBadge(expDate, isEn = false, nowMs = Date.now()) {
    if (!expDate) return null;
    const { status, daysLeft } = getExpirationStatus(expDate, nowMs);
    if (status === 'none') return null;
    const dateLabel = formatDateKeyVN(toLocalDateKey(expDate));
    const color = status === 'expired' ? '#dc2626' : status === 'soon' ? '#d97706' : '#16a34a';
    const overdueDays = typeof daysLeft === 'number' ? Math.abs(daysLeft) : 0;
    const countdown =
        status === 'expired'
            ? isEn
                ? overdueDays > 0
                    ? `Expired ${overdueDays} days`
                    : 'Expired today'
                : overdueDays > 0
                  ? `Đã hết hạn ${overdueDays} ngày`
                  : 'Đã hết hạn hôm nay'
            : isEn
              ? `${daysLeft} days left`
              : `Còn ${daysLeft} ngày`;
    return {
        status,
        color,
        text: `${dateLabel} (${countdown})`,
    };
}

export function matchesDeviceExpirationFilter(device, expByImei = {}, expFilter = 'all', nowMs = Date.now()) {
    if (!expFilter || expFilter === 'all') return true;
    const { status } = getDeviceExpirationInfo(device, expByImei, nowMs);
    return status === expFilter;
}

export function buildCruiseHistoryFilter({ deviceId, imei, start, end, errorMessages }) {
    if (!deviceId || !start || !end) {
        return { error: errorMessages.errorMissing };
    }
    const startDate = new Date(start);
    const endDate = new Date(end);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        return { error: errorMessages.errorInvalidDate };
    }
    if (endDate < startDate) {
        return { error: errorMessages.errorEndBeforeStart };
    }
    return {
        filter: { deviceId, imei: imei || '', start, end },
    };
}
