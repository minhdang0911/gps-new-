import * as XLSX from 'xlsx-js-style';
import { saveAs } from 'file-saver';
import { message } from 'antd';
import { findNearest } from '../util/geo';
import { loadDistrictGeoJson, findDistrictForPoint } from '../util/geoDistrict';
import {
    filterOverviewExportItems,
    buildExpiredExportColumns,
    buildSoonExportColumns,
} from './util/overviewExcelHelpers';

const isOnline = (cruiseItem) => {
    if (!cruiseItem) return false;
    const updated = cruiseItem.updatedAt || cruiseItem.createdAt;
    if (!updated) return false;
    return Date.now() - new Date(updated).getTime() < 24 * 60 * 60 * 1000;
};

const getTodayStr = () => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
};

const safeName = (s) => String(s || '').replace(/[\/\\?%*:|"<>]/g, '_').replace(/\s+/g, '_').trim();

const getDistName = (device) => {
    const dist = device.distributor_id;
    if (!dist) return '--';
    if (typeof dist === 'string') return dist;
    return dist.name || dist.username || dist._id || '--';
};

const applySheetStyle = (ws, rows, HDR_CLR, EVEN_BG, isEn = false) => {
    const headers = Object.keys(rows[0] || {});
    const statusColIdx = headers.indexOf(isEn ? 'Status' : 'Trạng thái');
    const range = XLSX.utils.decode_range(ws['!ref']);

    headers.forEach((_, idx) => {
        const ref = XLSX.utils.encode_cell({ r: 2, c: idx });
        if (!ws[ref]) return;
        ws[ref].s = {
            font:      { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
            fill:      { fgColor: { rgb: HDR_CLR } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
                top:    { style: 'thin', color: { rgb: 'AAAAAA' } },
                bottom: { style: 'thin', color: { rgb: 'AAAAAA' } },
                left:   { style: 'thin', color: { rgb: 'AAAAAA' } },
                right:  { style: 'thin', color: { rgb: 'AAAAAA' } },
            },
        };
    });

    for (let R = 3; R <= range.e.r; R++) {
        for (let C = range.s.c; C <= range.e.c; C++) {
            const ref  = XLSX.utils.encode_cell({ r: R, c: C });
            const cell = ws[ref];
            if (!cell) continue;
            cell.s = {
                alignment: { horizontal: C === 0 ? 'center' : 'left', vertical: 'center' },
                border: {
                    top:    { style: 'thin', color: { rgb: 'DDDDDD' } },
                    bottom: { style: 'thin', color: { rgb: 'DDDDDD' } },
                    left:   { style: 'thin', color: { rgb: 'DDDDDD' } },
                    right:  { style: 'thin', color: { rgb: 'DDDDDD' } },
                },
                fill: { fgColor: { rgb: R % 2 === 0 ? EVEN_BG : 'FFFFFF' } },
            };
            if (C === statusColIdx) {
                const online = String(cell.v).trim() === 'Online';
                cell.s.fill = { fgColor: { rgb: online ? 'E2F5EA' : 'FDE8E8' } };
                cell.s.font = { bold: true, color: { rgb: online ? '166534' : '991B1B' } };
                cell.s.alignment = { horizontal: 'center', vertical: 'center' };
            }
        }
    }

    ws['!cols'] = headers.map((key) => {
        const maxLen = Math.max(key.length, ...rows.map((r) => String(r[key] ?? '').length));
        return { wch: Math.min(maxLen + 4, 40) };
    });

    ws['!autofilter'] = {
        ref: XLSX.utils.encode_range({ s: { r: 2, c: 0 }, e: { r: range.e.r, c: range.e.c } }),
    };
};

const MODE_LABELS = {
    vi: { online: 'Thiết bị Online', offline: 'Thiết bị Offline', expired: 'Thiết bị đã hết hạn', soon: 'Thiết bị sắp hết hạn', all: 'Toàn bộ thiết bị' },
    en: { online: 'Online Devices', offline: 'Offline Devices', expired: 'Expired Devices', soon: 'Expiring Soon Devices', all: 'All Devices' },
};

const MODE_SLUGS = {
    vi: { all: 'ToanBo', online: 'Online', offline: 'Offline', expired: 'DaHetHan', soon: 'SapHetHan' },
    en: { all: 'All', online: 'Online', offline: 'Offline', expired: 'Expired', soon: 'ExpiringSoon' },
};

const buildOverviewRow = (x, i, resolveProvince, resolveDistrict, mode, isEn) => {
    const timeStr = x.lastUpdate ? new Date(x.lastUpdate).toLocaleString(isEn ? 'en-GB' : 'vi-VN') : '--';
    if (isEn) {
        return {
            'No.': i + 1,
            'IMEI': x.device.imei || '',
            'License Plate': x.device.license_plate || '',
            'Device Name': x.device.name || '',
            'Device Type': x.device.device_category_id?.name || x.device.device_category_id?.code || '',
            'Distributor': getDistName(x.device),
            ...(mode === 'expired' ? buildExpiredExportColumns(x.device, x.__exp, true) : {}),
            ...(mode === 'soon' ? buildSoonExportColumns(x.device, x.__exp, true) : {}),
            'Province/City': resolveProvince(x.cruise),
            'District': resolveDistrict(x.cruise),
            'Status': x.online ? 'Online' : 'Offline',
            'Last Update': timeStr,
            'Latitude (lat)': x.cruise?.lat ?? '',
            'Longitude (lon)': x.cruise?.lon ?? '',
            'Speed (km/h)': x.cruise?.vgp ?? '',
        };
    }
    return {
        'STT': i + 1,
        'IMEI': x.device.imei || '',
        'Biển số xe': x.device.license_plate || '',
        'Tên thiết bị': x.device.name || '',
        'Loại thiết bị': x.device.device_category_id?.name || x.device.device_category_id?.code || '',
        'Đại lý': getDistName(x.device),
        ...(mode === 'expired' ? buildExpiredExportColumns(x.device, x.__exp, false) : {}),
        ...(mode === 'soon' ? buildSoonExportColumns(x.device, x.__exp, false) : {}),
        'Tỉnh/TP': resolveProvince(x.cruise),
        'Quận/Huyện': resolveDistrict(x.cruise),
        'Trạng thái': x.online ? 'Online' : 'Offline',
        'Cập nhật lần cuối': timeStr,
        'Vĩ độ (lat)': x.cruise?.lat ?? '',
        'Kinh độ (lon)': x.cruise?.lon ?? '',
        'Tốc độ (km/h)': x.cruise?.vgp ?? '',
    };
};

export async function exportOverviewExcel({
    devices,
    cruiseByImei,
    mode = 'all',
    regionLabel = null,
    provinces = [],
    distributorName = null,
    isEn = false,
}) {
    const allWithStatus = devices.map((d) => {
        const cruise = cruiseByImei[d.imei];
        return { device: d, cruise, online: isOnline(cruise), lastUpdate: cruise?.updatedAt || cruise?.createdAt };
    });

    const filtered = filterOverviewExportItems(allWithStatus, mode);

    if (!filtered.length) {
        const emptyMsgs = {
            expired: isEn ? 'No expired devices to export!' : 'Không có thiết bị đã hết hạn để xuất!',
            soon: isEn ? 'No expiring soon devices (<= 30 days) to export!' : 'Không có thiết bị sắp hết hạn (<= 30 ngày) để xuất!',
            all: isEn ? 'No data to export!' : 'Không có dữ liệu để xuất!',
        };
        message.warning(emptyMsgs[mode] || emptyMsgs.all);
        return;
    }

    const resolveProvince = (cruise) => {
        if (!cruise?.lat || !cruise?.lon || !provinces.length) return '';
        return findNearest(cruise.lat, cruise.lon, provinces)?.full_name || '';
    };

    if (filtered.some((x) => x.cruise?.lat && x.cruise?.lon)) {
        await loadDistrictGeoJson();
    }
    const resolveDistrict = (cruise) => {
        if (!cruise?.lat || !cruise?.lon) return '';
        const provName = resolveProvince(cruise);
        const res = findDistrictForPoint(cruise.lat, cruise.lon, { provinceName: provName });
        if (!res?.feature) return '';
        const loai = res.feature.properties?.loai || '';
        const ten  = res.feature.properties?.ten_huyen || res.feature.properties?.Ten_Huyen || '';
        return `${loai} ${ten}`.trim();
    };

    const rows = filtered.map((x, i) => buildOverviewRow(x, i, resolveProvince, resolveDistrict, mode, isEn));
    const langKey = isEn ? 'en' : 'vi';
    const modeLabel = MODE_LABELS[langKey][mode] || MODE_LABELS[langKey].all;

    const hdrColor = mode === 'expired' ? 'DC2626' : mode === 'soon' ? 'D97706' : '1677FF';
    const subFill  = mode === 'expired' ? 'FEF2F2' : mode === 'soon' ? 'FFFBEB' : 'EBF2FF';
    const evenRow  = mode === 'expired' ? 'FFF5F5' : mode === 'soon' ? 'FEF9EE' : 'F5F8FF';

    const filterParts = [
        distributorName ? `${isEn ? 'Distributor' : 'Đại lý'}: ${distributorName}` : null,
        regionLabel     ? `${isEn ? 'Region' : 'Khu vực'}: ${regionLabel}`         : null,
    ].filter(Boolean);
    const filterSuffix = filterParts.length ? ` — ${filterParts.join(' | ')}` : '';
    const titleText    = isEn ? `${modeLabel} Report${filterSuffix} — IKY GPS` : `Báo cáo ${modeLabel}${filterSuffix} — IKY GPS`;
    const subtitleText = isEn
        ? `Exported at: ${new Date().toLocaleString('en-GB')}  |  Total: ${filtered.length} devices`
        : `Xuất lúc: ${new Date().toLocaleString('vi-VN')}  |  Tổng: ${filtered.length} thiết bị`;

    const ws = XLSX.utils.json_to_sheet(rows, { origin: 'A3' });
    const colCount = Object.keys(rows[0]).length;

    ws['A1'] = { v: titleText, t: 's', s: { font: { bold: true, sz: 16, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: hdrColor } }, alignment: { horizontal: 'center', vertical: 'center' } } };
    ws['A2'] = { v: subtitleText, t: 's', s: { font: { italic: true, sz: 10, color: { rgb: '555555' } }, fill: { fgColor: { rgb: subFill } }, alignment: { horizontal: 'left', vertical: 'center' } } };
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } }];
    ws['!rows'] = [{ hpt: 28 }, { hpt: 18 }, { hpt: 22 }];

    applySheetStyle(ws, rows, hdrColor, evenRow, isEn);

    const modeSlug = MODE_SLUGS[langKey][mode] || MODE_SLUGS[langKey].all;
    const distSlug = distributorName ? `_${safeName(distributorName)}` : '';
    const regSlug  = regionLabel     ? `_${safeName(regionLabel)}`     : '';
    const filePrefix = isEn ? 'Devices' : 'ThietBi';
    const fileName = `${filePrefix}_${modeSlug}${distSlug}${regSlug}_${getTodayStr()}.xlsx`;
    const sheetName = [modeLabel, distributorName, regionLabel].filter(Boolean).join(' - ').slice(0, 31);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellStyles: true });
    saveAs(new Blob([buf]), fileName);
}

export async function exportByRegion({ devices, cruiseByImei, province, district, provinces, isEn = false }) {
    let filtered = devices.filter((d) => {
        const cruise = cruiseByImei[d.imei];
        if (!cruise?.lat || !cruise?.lon) return false;
        return findNearest(cruise.lat, cruise.lon, provinces)?.id === province.id;
    });

    if (district) {
        await loadDistrictGeoJson();
        filtered = filtered.filter((d) => {
            const cruise = cruiseByImei[d.imei];
            if (!cruise?.lat || !cruise?.lon) return false;
            const res = findDistrictForPoint(cruise.lat, cruise.lon, { provinceName: province.full_name });
            return res?.feature?.properties?.ma_huyen === district.properties?.ma_huyen;
        });
    }

    if (!filtered.length) {
        message.warning(isEn ? 'No devices with GPS data in the selected region!' : 'Không có thiết bị nào thuộc khu vực đã chọn có dữ liệu GPS!');
        return;
    }

    const regionLabel = district
        ? `${district.properties?.loai || ''} ${district.properties?.ten_huyen || ''} - ${province.full_name}`
        : province.full_name;

    const titleText = isEn ? `Region Devices: ${regionLabel} — IKY GPS` : `Thiết bị khu vực: ${regionLabel} — IKY GPS`;
    const subtitleText = isEn
        ? `Exported at: ${new Date().toLocaleString('en-GB')}  |  Total: ${filtered.length} devices`
        : `Xuất lúc: ${new Date().toLocaleString('vi-VN')}  |  Tổng: ${filtered.length} thiết bị`;

    const rows = filtered.map((d, i) =>
        buildOverviewRow(
            { device: d, cruise: cruiseByImei[d.imei], online: isOnline(cruiseByImei[d.imei]), lastUpdate: cruiseByImei[d.imei]?.updatedAt || cruiseByImei[d.imei]?.createdAt },
            i,
            () => province.full_name || '',
            () => (district ? `${district.properties?.loai || ''} ${district.properties?.ten_huyen || ''}`.trim() : ''),
            'region',
            isEn,
        ),
    );

    const ws = XLSX.utils.json_to_sheet(rows, { origin: 'A3' });
    const colCount = Object.keys(rows[0]).length;
    ws['A1'] = { v: titleText, t: 's', s: { font: { bold: true, sz: 16, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '0F766E' } }, alignment: { horizontal: 'center', vertical: 'center' } } };
    ws['A2'] = { v: subtitleText, t: 's', s: { font: { italic: true, sz: 10, color: { rgb: '555555' } }, fill: { fgColor: { rgb: 'CCFBF1' } }, alignment: { horizontal: 'left', vertical: 'center' } } };
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } }];
    ws['!rows'] = [{ hpt: 28 }, { hpt: 18 }, { hpt: 22 }];

    applySheetStyle(ws, rows, '0F766E', 'F0FDFA', isEn);

    const provSlug = safeName(province.full_name);
    const distSlug = district ? `_${safeName(district.properties?.ten_huyen || '')}` : '';
    const filePrefix = isEn ? 'Region' : 'KhuVuc';
    const fileName = `${filePrefix}_${provSlug}${distSlug}_${getTodayStr()}.xlsx`;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, regionLabel.slice(0, 31));
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array', cellStyles: true });
    saveAs(new Blob([buf]), fileName);
}
