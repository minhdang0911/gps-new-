import { matchesDeviceExpirationFilter } from '../../monitor/util/monitorExpiration';
import { formatDateKeyVN, toLocalDateKey, getExpirationStatus } from '../../overview/util/expirationStats';

const EXP_EXCEL_STYLES = {
    expired: {
        fill: { fgColor: { rgb: 'FEE2E2' } },
        font: { bold: true, color: { rgb: 'DC2626' } },
    },
    soon: {
        fill: { fgColor: { rgb: 'FEF3C7' } },
        font: { bold: true, color: { rgb: 'B45309' } },
    },
    active: {
        fill: { fgColor: { rgb: 'DCFCE7' } },
        font: { bold: false, color: { rgb: '15803D' } },
    },
};

export async function exportDevicesExcel({ getDevices, total, filters, expByImei = {}, t, isEn = false, getTodayForFileName }) {
    const expFilter = filters?.expFilter || 'all';
    const { expFilter: _ignored, ...apiFilters } = filters || {};

    const resAll = await getDevices({
        page: 1,
        limit: expFilter !== 'all' ? 200000 : (total || 999999),
        ...apiFilters,
    });

    const rawDevices = resAll?.devices || [];
    const allDevices =
        expFilter === 'all'
            ? rawDevices
            : rawDevices.filter((d) => matchesDeviceExpirationFilter(d, expByImei, expFilter));
    if (!allDevices.length) {
        return { ok: false, reason: 'NO_DATA' };
    }

    const XLSX = await import('xlsx-js-style');
    const { saveAs } = await import('file-saver');

    const colDeviceType = t?.deviceType || (isEn ? 'Device Type' : 'Loại thiết bị');
    const colExpiry = t?.expiryDate || (isEn ? 'Expiry Date' : 'Ngày hết hạn');
    const colPhone = t?.phone || (isEn ? 'Phone' : 'Số ĐT');
    const colPlate = t?.plate || (isEn ? 'License Plate' : 'Biển số');
    const colCustomer = isEn ? 'Customer' : 'KháchHàng';
    const colDistributor = t?.distributor || (isEn ? 'Distributor' : 'ĐạiLý');
    const colCreatedAt = t?.createdDate || (isEn ? 'Created At' : 'NgàyTạo');
    const colDriver = t?.driver || (isEn ? 'Driver' : 'Lái xe');
    const unassignedLabel = isEn ? 'Unassigned' : 'Chưa gán';

    const rowExpStatuses = [];
    const excelData = allDevices.map((d) => {
        const imeiKey = d?.imei ? String(d.imei).trim() : '';
        const expDate = expByImei?.[imeiKey]?.date_exp || d?.date_exp || null;
        const { status } = getExpirationStatus(expDate);
        rowExpStatuses.push(status);
        const dateKey = expDate ? toLocalDateKey(expDate) : '';
        return {
            IMEI: d.imei,
            [colDeviceType]: d.device_category_id?.name || '-',
            [colExpiry]: dateKey ? formatDateKeyVN(dateKey) : '-',
            [colPhone]: d.phone_number || '-',
            [colPlate]: d.license_plate || '-',
            [colCustomer]: d.user_id?.email || unassignedLabel,
            [colDistributor]: d.distributor_id?.username || '-',
            [colCreatedAt]: new Date(d.createdAt).toLocaleString(isEn ? 'en-GB' : 'vi-VN'),
            [colDriver]: d.driver || '-',
        };
    });

    const ws = XLSX.utils.json_to_sheet(excelData, { origin: 'A2' });
    const headers = Object.keys(excelData[0]);

    const title = isEn ? 'Device List Report' : 'Báo cáo danh sách thiết bị';
    ws['A1'] = { v: title, t: 's' };
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } }];

    ws['A1'].s = {
        font: { bold: true, sz: 18, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '4F81BD' } },
        alignment: { horizontal: 'center', vertical: 'center' },
    };

    ws['!rows'] = [{ hpt: 28 }, { hpt: 22 }];

    headers.forEach((h, idx) => {
        const cellRef = XLSX.utils.encode_cell({ r: 1, c: idx });
        if (!ws[cellRef]) return;

        ws[cellRef].s = {
            font: { bold: true, color: { rgb: 'FFFFFF' } },
            fill: { fgColor: { rgb: '4F81BD' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
                top: { style: 'thin', color: { rgb: '000000' } },
                bottom: { style: 'thin', color: { rgb: '000000' } },
                left: { style: 'thin', color: { rgb: '000000' } },
                right: { style: 'thin', color: { rgb: '000000' } },
            },
        };
    });

    const range = XLSX.utils.decode_range(ws['!ref']);
    const khCol = headers.indexOf(colCustomer);
    const expCol = headers.indexOf(colExpiry);

    for (let R = range.s.r; R <= range.e.r; R++) {
        for (let C = range.s.c; C <= range.e.c; C++) {
            const ref = XLSX.utils.encode_cell({ r: R, c: C });
            const cell = ws[ref];
            if (!cell) continue;

            cell.s = cell.s || {};
            cell.s.alignment = { horizontal: 'center', vertical: 'center' };
            cell.s.border = {
                top: { style: 'thin', color: { rgb: '000000' } },
                bottom: { style: 'thin', color: { rgb: '000000' } },
                left: { style: 'thin', color: { rgb: '000000' } },
                right: { style: 'thin', color: { rgb: '000000' } },
            };

            if (R > 1) {
                if (R % 2 === 0) {
                    cell.s.fill = cell.s.fill || {};
                    cell.s.fill.fgColor = cell.s.fill.fgColor || { rgb: 'F9F9F9' };
                }
                if (C === expCol) {
                    const expStyle = EXP_EXCEL_STYLES[rowExpStatuses[R - 2]];
                    if (expStyle) {
                        cell.s.fill = expStyle.fill;
                        cell.s.font = expStyle.font;
                    }
                }
                if (C === khCol && String(cell.v).trim() === unassignedLabel) {
                    cell.s.fill = { fgColor: { rgb: 'FFF2CC' } };
                }
            }
        }
    }

    ws['!cols'] = headers.map((key) => {
        const maxLen = Math.max(key.length, ...excelData.map((row) => String(row[key] || '').length));
        return { wch: maxLen + 4 };
    });

    ws['!autofilter'] = {
        ref: XLSX.utils.encode_range({ s: { r: 1, c: 0 }, e: { r: range.e.r, c: range.e.c } }),
    };

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Devices');

    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellStyles: true });
    const filePrefix = isEn ? 'DeviceList' : 'DanhSachThietBi';
    saveAs(new Blob([excelBuffer]), `${filePrefix}_${getTodayForFileName()}.xlsx`);

    return { ok: true };
}
