import * as XLSX from 'xlsx-js-style';
import { calcTotalDistanceKm } from './cruiseUtils';
import { formatExcelTime, pad2, reducePointsForExcel, safeStr } from './cruiseReportHelpers';
import { parseValidMil, summarizeRouteOdo } from '../cruise/util/cruiseOdo';

const BORDER_LIGHT = {
    top: { style: 'thin', color: { rgb: 'E5E7EB' } },
    bottom: { style: 'thin', color: { rgb: 'E5E7EB' } },
    left: { style: 'thin', color: { rgb: 'E5E7EB' } },
    right: { style: 'thin', color: { rgb: 'E5E7EB' } },
};

const BORDER_HEADER = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

/* =======================
   STYLES
======================= */
const STYLES = {
    title: {
        font: { bold: true, sz: 16, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1677FF' } },
        alignment: { horizontal: 'center', vertical: 'center' },
    },
    label: {
        font: { bold: true, color: { rgb: '111827' } },
        fill: { fgColor: { rgb: 'E5E7EB' } },
        alignment: { horizontal: 'left', vertical: 'center' },
        border: BORDER_LIGHT,
    },
    value: {
        alignment: { horizontal: 'left', vertical: 'center', wrapText: false },
        border: BORDER_LIGHT,
    },
    header: {
        font: { bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1F2937' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: BORDER_HEADER,
    },
    cell: {
        alignment: { vertical: 'center', wrapText: false },
        border: BORDER_LIGHT,
    },
    num: {
        alignment: { vertical: 'center', horizontal: 'right' },
        border: BORDER_LIGHT,
    },
};

/* =======================
   HELPERS
======================= */
const mkCell = (v, s, t) => ({ v, t: t || (typeof v === 'number' ? 'n' : 's'), s });

const setColWidths = (ws, widths) => {
    ws['!cols'] = widths.map((wch) => ({ wch }));
};

const setMerges = (ws, merges) => {
    ws['!merges'] = merges;
};

const setFreeze = (ws, row = 0, col = 0) => {
    ws['!freeze'] = { xSplit: col, ySplit: row };
};

const setAutoFilter = (ws, ref) => {
    ws['!autofilter'] = { ref };
};

const rangeA1 = (r1, c1, r2, c2) => {
    const s = XLSX.utils.encode_cell({ r: r1, c: c1 });
    const e = XLSX.utils.encode_cell({ r: r2, c: c2 });
    return `${s}:${e}`;
};

/* =======================
   I18N
======================= */
const I18N = {
    vi: {
        sheet: 'Lộ trình',
        title: 'BÁO CÁO LỘ TRÌNH',
        meta: {
            vehicle: 'Phương tiện',
            imei: 'IMEI',
            plate: 'Biển số',
            timeRange: 'Khoảng thời gian',
            gpsDistance: 'Quãng đường (GPS)',
            odoDistance: 'Quãng đường (Đồng hồ xe)',
        },
        cols: {
            idx: 'STT',
            time: 'Thời gian',
            lat: 'Vĩ độ',
            lon: 'Kinh độ',
            speed: 'Tốc độ',
            acc: 'Trạng thái máy',
            odo: 'Đồng hồ xe (km)',
        },
        acc: { on: 'Mở máy', off: 'Tắt máy' },
        fileName: 'BaoCaoLoTrinh',
    },
    en: {
        sheet: 'Route',
        title: 'CRUISE REPORT',
        meta: {
            vehicle: 'Vehicle',
            imei: 'IMEI',
            plate: 'Plate',
            timeRange: 'Time range',
            gpsDistance: 'Distance (GPS)',
            odoDistance: 'Distance (Odometer)',
        },
        cols: {
            idx: '#',
            time: 'Time',
            lat: 'Latitude',
            lon: 'Longitude',
            speed: 'Speed',
            acc: 'Engine',
            odo: 'Odometer (km)',
        },
        acc: { on: 'On', off: 'Off' },
        fileName: 'CruiseReport',
    },
};

/* =======================
   MAIN EXPORT
======================= */
export const exportCruiseRouteOnlyExcel = ({
    isEn,
    device,
    startText,
    endText,
    rawRouteData,
    stats,
    distanceMetersFn,
    maxExportRecords = 2000,
}) => {
    const T = isEn ? I18N.en : I18N.vi;
    if (!rawRouteData?.length) return;

    const exportPoints = reducePointsForExcel(rawRouteData, distanceMetersFn, maxExportRecords);
    const odoSummary = summarizeRouteOdo(rawRouteData);
    const gpsDistanceKm = Number.isFinite(stats?.totalDistanceKm)
        ? stats.totalDistanceKm
        : calcTotalDistanceKm(rawRouteData);
    const odoDistanceKm = stats?.odoDistanceKm !== undefined
        ? stats.odoDistanceKm
        : odoSummary.distanceKm;

    const plate = safeStr(device?.license_plate || '');
    const imei = safeStr(device?.imei || '');
    const vehicleName = safeStr(device?.vehicle_category_id?.name || '');

    const timeRange = `${formatExcelTime(startText)} → ${formatExcelTime(endText)}`;

    const wb = XLSX.utils.book_new();
    const ws = {};
    const COLS = 7;

    // Title
    ws[XLSX.utils.encode_cell({ r: 0, c: 0 })] = mkCell(T.title, STYLES.title);
    for (let c = 1; c < COLS; c++) {
        ws[XLSX.utils.encode_cell({ r: 0, c })] = mkCell('', STYLES.title);
    }

    const merges = [{ s: { r: 0, c: 0 }, e: { r: 0, c: COLS - 1 } }];

    // Meta
    const metaRows = [
        {
            Lk: T.meta.vehicle,
            Lv: vehicleName || '-',
            Rk: T.meta.plate,
            Rv: plate || '-',
        },
        {
            Lk: T.meta.imei,
            Lv: imei || '-',
            Rk: T.meta.timeRange,
            Rv: timeRange,
        },
        {
            Lk: T.meta.gpsDistance,
            Lv: `${gpsDistanceKm.toFixed(3)} km`,
            Rk: T.meta.odoDistance,
            Rv: odoDistanceKm === null ? '-- km' : `${odoDistanceKm.toFixed(3)} km`,
        },
    ];

    let r = 2;
    for (const m of metaRows) {
        ws[XLSX.utils.encode_cell({ r, c: 0 })] = mkCell(m.Lk, STYLES.label);
        ws[XLSX.utils.encode_cell({ r, c: 1 })] = mkCell(m.Lv, STYLES.value);
        ws[XLSX.utils.encode_cell({ r, c: 2 })] = mkCell('', STYLES.value);

        ws[XLSX.utils.encode_cell({ r, c: 3 })] = mkCell(m.Rk, STYLES.label);
        ws[XLSX.utils.encode_cell({ r, c: 4 })] = mkCell(m.Rv, STYLES.value);
        ws[XLSX.utils.encode_cell({ r, c: 5 })] = mkCell('', STYLES.value);
        ws[XLSX.utils.encode_cell({ r, c: 6 })] = mkCell('', STYLES.value);
        merges.push(
            { s: { r, c: 1 }, e: { r, c: 2 } },
            { s: { r, c: 4 }, e: { r, c: 6 } },
        );
        r++;
    }
    setMerges(ws, merges);

    // Header
    const headerRow = 7;
    const headers = [T.cols.idx, T.cols.time, T.cols.lat, T.cols.lon, T.cols.speed, T.cols.acc, T.cols.odo];

    headers.forEach((h, c) => {
        ws[XLSX.utils.encode_cell({ r: headerRow, c })] = mkCell(h, STYLES.header);
    });

    // Data
    for (let i = 0; i < exportPoints.length; i++) {
        const p = exportPoints[i];
        const row = headerRow + 1 + i;

        const speedNum = Number(p?.spd ?? p?.velocityNum ?? 0) || 0;
        const accOn = Number(p?.acc ?? 0) === 0;
        const accText = accOn ? T.acc.on : T.acc.off;
        const milVal = parseValidMil(p?.mil);

        ws[XLSX.utils.encode_cell({ r: row, c: 0 })] = mkCell(i + 1, STYLES.num, 'n');
        ws[XLSX.utils.encode_cell({ r: row, c: 1 })] = mkCell(formatExcelTime(p?.dateTime), STYLES.cell);
        ws[XLSX.utils.encode_cell({ r: row, c: 2 })] = mkCell(p.lat, STYLES.num, 'n');
        ws[XLSX.utils.encode_cell({ r: row, c: 3 })] = mkCell(p.lon, STYLES.num, 'n');
        ws[XLSX.utils.encode_cell({ r: row, c: 4 })] = mkCell(speedNum, STYLES.num, 'n');
        ws[XLSX.utils.encode_cell({ r: row, c: 5 })] = mkCell(accText, STYLES.cell);
        ws[XLSX.utils.encode_cell({ r: row, c: 6 })] = milVal === null
            ? mkCell('', STYLES.cell)
            : mkCell(milVal, STYLES.num, 'n');
    }

    ws['!ref'] = rangeA1(0, 0, headerRow + exportPoints.length, 6);

    setColWidths(ws, [22, 24, 14, 26, 12, 16, 16]);
    setFreeze(ws, headerRow + 1, 0);
    setAutoFilter(ws, rangeA1(headerRow, 0, headerRow, 6));

    ws['!rows'] = [];
    ws['!rows'][0] = { hpt: 26 };
    ws['!rows'][headerRow] = { hpt: 22 };

    XLSX.utils.book_append_sheet(wb, ws, T.sheet);

    const now = new Date();

    const DD = pad2(now.getDate());
    const MM = pad2(now.getMonth() + 1);
    const YYYY = now.getFullYear();
    const HH = pad2(now.getHours());
    const MI = pad2(now.getMinutes());
    const SS = pad2(now.getSeconds());

    // làm sạch biển số cho an toàn tên file
    const plateSafe = (plate || 'vehicle').replace(/[^\w\-]+/g, '_').replace(/_+/g, '_');

    const fileName = `${T.fileName}_${plateSafe}_${DD}-${MM}-${YYYY}_${HH}${MI}${SS}.xlsx`;
    XLSX.writeFile(wb, fileName);
};
