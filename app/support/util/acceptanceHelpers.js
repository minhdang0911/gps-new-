/**
 * @file acceptanceHelpers.js
 * @description Pure helpers for parsing, normalizing, and evaluating IKY-GPS acceptance data.
 */

export const isValidImei = (v) => /^\d{10,20}$/.test(String(v || '').trim());

export const safeVal = (v, fallback = '--') => (v === null || v === undefined || v === '' ? fallback : v);

export const lineValue = (v, fallback = '____________________') =>
    v === null || v === undefined || v === '' ? fallback : v;

export const minutesDiff = (iso) => {
    if (!iso) return null;
    const t = new Date(iso).getTime();
    if (Number.isNaN(t)) return null;
    return Math.round((Date.now() - t) / 60000);
};

export const pad2 = (n) => String(n).padStart(2, '0');

export const formatDateTime = (iso) => {
    if (!iso) return '--';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return safeVal(iso);
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

export const formatNow = () => {
    const d = new Date();
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

export const formatFileDateTime = (date = new Date()) =>
    `${pad2(date.getHours())}-${pad2(date.getMinutes())}_${pad2(date.getDate())}-${pad2(date.getMonth() + 1)}-${date.getFullYear()}`;

export const slugFileName = (str = '') =>
    String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase();

export const normalizeBattery = (raw) => raw?.batteryStatus || raw || null;
export const normalizeCruise = (raw) => raw?.cruise || raw || null;

const numOrUndef = (v) => {
    if (v === null || v === undefined || v === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
};

export const extractDeviceSim = (device, cruise = null) =>
    device?.phone_number ||
    device?.phone ||
    device?.sim_phone_number ||
    device?.sim ||
    device?.imsi ||
    device?.iccid ||
    cruise?.imsi ||
    '';

export const extractDeviceVehicle = (device) =>
    device?.vehicle_category_id?.name || device?.vehicle_type || '';

/** Resolve battery mode label consistently with MonitorBatteryTab. */
export const resolveBatteryStatusLabel = (battery, curNum, lang = 'vi') => {
    const raw = String(battery?.status || '').trim().toLowerCase();
    const isEn = lang === 'en';
    if (curNum !== undefined) {
        if (curNum > 0) return isEn ? 'Charging' : 'Đang sạc';
        if (curNum < 0) return isEn ? 'Discharging' : 'Đang xả';
    }
    if (raw === 'charging' || raw === 'charge') return isEn ? 'Charging' : 'Đang sạc';
    if (raw === 'discharging' || raw === 'discharge') return isEn ? 'Discharging' : 'Đang xả';
    if (raw === 'idle') return isEn ? 'Idle (Standby)' : 'Chờ (Idle)';
    return battery?.status || (curNum === 0 ? (isEn ? 'Idle (Standby)' : 'Chờ (Idle)') : undefined);
};

export const buildAcceptanceData = (sourceDiagData, lang = 'vi') => {
    if (!sourceDiagData) return null;

    const device = sourceDiagData.device || {};
    const battery = sourceDiagData.battery || {};
    const cruise = sourceDiagData.lastCruise || {};

    const current = numOrUndef(battery?.cur ?? battery?.current);
    const voltage = numOrUndef(battery?.vavg ?? battery?.vmax ?? battery?.vmin ?? battery?.voltage);
    const soc = numOrUndef(battery?.soc);
    const soh = numOrUndef(battery?.soh);
    const temperature = numOrUndef(battery?.tavg ?? battery?.tmax ?? battery?.temperature);
    const cycle = numOrUndef(battery?.chc ?? battery?.cycle);
    const speed = numOrUndef(cruise?.vlp ?? cruise?.spd ?? cruise?.vgp);
    const odo = numOrUndef(cruise?.mil ?? battery?.mil);

    return {
        imei: device?.imei || sourceDiagData.imei || '',
        vehicle: extractDeviceVehicle(device),
        deviceName: device?.device_category_id?.name || '',
        plate: device?.license_plate || '',
        customer:
            device?.driver ||
            device?.user_id?.fullName ||
            device?.user_id?.username ||
            device?.user_id?.email ||
            '',
        sim: extractDeviceSim(device, cruise),
        distributor: device?.distributor_id?.username || '',
        installTime: formatNow(),

        firmware: cruise?.fwr || '',
        lat: cruise?.lat,
        lon: cruise?.lon,
        speed,
        odo,
        acc: cruise?.acc,
        cruiseTime: cruise?.updatedAt || cruise?.createdAt || null,

        voltage,
        current,
        soc,
        soh,
        temperature,
        batteryStatus: resolveBatteryStatusLabel(battery, current, lang),
        rawBatteryStatus: battery?.status,
        cycle,
        batteryTime: battery?.updatedAt || battery?.time || null,
    };
};

export const computeAcceptanceChecks = (diagData) => {
    if (!diagData) return null;
    const { device, battery, lastCruise } = diagData;

    const lastCruiseAgeMin = minutesDiff(lastCruise?.updatedAt || lastCruise?.createdAt);
    const batteryAgeMin = minutesDiff(battery?.updatedAt || battery?.time);

    const deviceFound = Boolean(device?._id || device?.imei);
    const onlineOk = lastCruiseAgeMin !== null ? lastCruiseAgeMin <= 5 : null;
    const lat = numOrUndef(lastCruise?.lat);
    const lon = numOrUndef(lastCruise?.lon);
    const gpsOk =
        lat !== undefined && lon !== undefined && (Math.abs(lat) > 0.01 || Math.abs(lon) > 0.01)
            ? true
            : lastCruise
              ? false
              : null;

    const voltNum = numOrUndef(battery?.vavg ?? battery?.vmax ?? battery?.vmin ?? battery?.voltage);
    const voltOk = voltNum !== undefined ? voltNum >= 10 && voltNum <= 150 : null;
    const socNum = numOrUndef(battery?.soc);
    const socOk = socNum !== undefined ? socNum >= 0 && socNum <= 100 : null;

    return { deviceFound, onlineOk, gpsOk, voltOk, socOk, lastCruiseAgeMin, batteryAgeMin };
};

/**
 * Compute checklist item IDs that pass automated API acceptance standards.
 */
export const buildAutoCheckedMap = (acceptanceData, checks) => {
    if (!acceptanceData || !checks) return {};

    const spd = acceptanceData.speed;
    const cur = acceptanceData.current;
    const odo = acceptanceData.odo;
    const soc = acceptanceData.soc;
    const soh = acceptanceData.soh;
    const cyc = acceptanceData.cycle;
    const temp = acceptanceData.temperature;
    const rawStatus = String(acceptanceData.rawBatteryStatus || '').toLowerCase();

    const onlinePass = checks.onlineOk === true;
    const gpsPass = checks.gpsOk === true;
    const speedPass = spd !== undefined && spd >= 8 && spd <= 12;
    const odoPass = odo !== undefined && odo >= 0;
    const voltPass = checks.voltOk === true;
    const currentPass = cur !== undefined && cur > 0.5 && cur <= 30;
    const statusPass = rawStatus === 'charging' || (cur !== undefined && cur > 0.5);
    const socPass = soc !== undefined && soc >= 0 && soc <= 100;
    const sohPass = soh !== undefined && soh >= 80 && soh <= 100;
    const cyclePass = cyc !== undefined && cyc >= 0;
    const tempPass = temp !== undefined && temp >= 10 && temp <= 55;

    return {
        c1: onlinePass,
        c2: gpsPass,
        d_speed: speedPass,
        d_odo: odoPass,
        d_volt: voltPass,
        d_current: currentPass,
        d_status: statusPass,
        d_soc: socPass,
        d_soh: sohPass,
        d_cycle: cyclePass,
        d_temp: tempPass,
        g1: onlinePass,
        g4: gpsPass,
        g5: speedPass,
        g6: odoPass,
        g7: voltPass,
        g8: currentPass,
        g9: statusPass,
        g10: socPass,
        g11: sohPass,
        g12: cyclePass,
        g13: tempPass,
    };
};
