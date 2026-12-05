import {
    formatDateKeyVN,
    getExpirationStatus,
    toLocalDateKey,
} from './expirationStats';

export function filterOverviewExportItems(items = [], mode = 'all', nowMs = Date.now()) {
    if (mode === 'online') return items.filter((x) => x.online);
    if (mode === 'offline') return items.filter((x) => !x.online);
    if (mode === 'expired' || mode === 'soon') {
        return items
            .map((x) => {
                const exp = getExpirationStatus(x.device?.date_exp, nowMs);
                return { ...x, __exp: exp };
            })
            .filter((x) => x.__exp.status === mode)
            .sort((a, b) => new Date(a.device.date_exp).getTime() - new Date(b.device.date_exp).getTime());
    }
    return items;
}

export function buildExpiredExportColumns(device, expInfo, isEn = false) {
    const overdueDays = typeof expInfo?.daysLeft === 'number' ? Math.max(0, Math.abs(expInfo.daysLeft)) : '';
    const dateVal = device?.date_exp ? formatDateKeyVN(toLocalDateKey(device.date_exp)) : '--';
    if (isEn) {
        return {
            'Driver': device?.driver || '--',
            'Phone': device?.phone_number || '--',
            'Expiration Date': dateVal,
            'Overdue (days)': overdueDays,
        };
    }
    return {
        'Tài xế': device?.driver || '--',
        'Số điện thoại': device?.phone_number || '--',
        'Ngày hết hạn': dateVal,
        'Quá hạn (ngày)': overdueDays,
    };
}

export function buildSoonExportColumns(device, expInfo, isEn = false) {
    const daysLeft = typeof expInfo?.daysLeft === 'number' ? Math.max(0, expInfo.daysLeft) : '';
    const dateVal = device?.date_exp ? formatDateKeyVN(toLocalDateKey(device.date_exp)) : '--';
    if (isEn) {
        return {
            'Driver': device?.driver || '--',
            'Phone': device?.phone_number || '--',
            'Expiration Date': dateVal,
            'Days Left': daysLeft,
        };
    }
    return {
        'Tài xế': device?.driver || '--',
        'Số điện thoại': device?.phone_number || '--',
        'Ngày hết hạn': dateVal,
        'Còn lại (ngày)': daysLeft,
    };
}
