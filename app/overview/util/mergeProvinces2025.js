const MERGE_MAP_RAW = {
    'ha giang': 'Tỉnh Tuyên Quang',
    'tuyen quang': 'Tỉnh Tuyên Quang',
    'yen bai': 'Tỉnh Lào Cai',
    'lao cai': 'Tỉnh Lào Cai',
    'bac kan': 'Tỉnh Thái Nguyên',
    'thai nguyen': 'Tỉnh Thái Nguyên',
    'vinh phuc': 'Tỉnh Phú Thọ',
    'hoa binh': 'Tỉnh Phú Thọ',
    'phu tho': 'Tỉnh Phú Thọ',
    'bac giang': 'Tỉnh Bắc Ninh',
    'bac ninh': 'Tỉnh Bắc Ninh',
    'hai duong': 'Thành phố Hải Phòng',
    'hai phong': 'Thành phố Hải Phòng',
    'thai binh': 'Tỉnh Hưng Yên',
    'hung yen': 'Tỉnh Hưng Yên',
    'ha nam': 'Tỉnh Ninh Bình',
    'nam dinh': 'Tỉnh Ninh Bình',
    'ninh binh': 'Tỉnh Ninh Bình',
    'quang binh': 'Tỉnh Quảng Trị',
    'quang tri': 'Tỉnh Quảng Trị',
    'quang nam': 'Thành phố Đà Nẵng',
    'da nang': 'Thành phố Đà Nẵng',
    'kon tum': 'Tỉnh Quảng Ngãi',
    'quang ngai': 'Tỉnh Quảng Ngãi',
    'binh dinh': 'Tỉnh Gia Lai',
    'gia lai': 'Tỉnh Gia Lai',
    'phu yen': 'Tỉnh Đắk Lắk',
    'dak lak': 'Tỉnh Đắk Lắk',
    'ninh thuan': 'Tỉnh Khánh Hòa',
    'khanh hoa': 'Tỉnh Khánh Hòa',
    'dak nong': 'Tỉnh Lâm Đồng',
    'binh thuan': 'Tỉnh Lâm Đồng',
    'lam dong': 'Tỉnh Lâm Đồng',
    'binh phuoc': 'Tỉnh Đồng Nai',
    'dong nai': 'Tỉnh Đồng Nai',
    'binh duong': 'Thành phố Hồ Chí Minh',
    'ba ria vung tau': 'Thành phố Hồ Chí Minh',
    'ho chi minh': 'Thành phố Hồ Chí Minh',
    'long an': 'Tỉnh Tây Ninh',
    'tay ninh': 'Tỉnh Tây Ninh',
    'tien giang': 'Tỉnh Đồng Tháp',
    'dong thap': 'Tỉnh Đồng Tháp',
    'ben tre': 'Tỉnh Vĩnh Long',
    'tra vinh': 'Tỉnh Vĩnh Long',
    'vinh long': 'Tỉnh Vĩnh Long',
    'hau giang': 'Thành phố Cần Thơ',
    'soc trang': 'Thành phố Cần Thơ',
    'can tho': 'Thành phố Cần Thơ',
    'kien giang': 'Tỉnh An Giang',
    'an giang': 'Tỉnh An Giang',
    'bac lieu': 'Tỉnh Cà Mau',
    'ca mau': 'Tỉnh Cà Mau',
};

function normProv(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/^(tinh|thanh pho|tp\.?)\s+/i, '')
        .replace(/-/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function mapProvinceTo2025(name) {
    const key = normProv(name);
    return MERGE_MAP_RAW[key] || name;
}

export function mergeProvinceGroups2025(groups = {}) {
    const merged = {};
    Object.entries(groups || {}).forEach(([provKey, grp]) => {
        const origProv = grp?.province || grp;
        const origName = origProv?.full_name || origProv?.name || provKey;
        const targetName = mapProvinceTo2025(origName);
        if (!merged[targetName]) {
            merged[targetName] = {
                province: {
                    ...origProv,
                    id: targetName,
                    name: targetName,
                    full_name: targetName,
                    origIds: [],
                },
                items: [],
            };
        }
        const m = merged[targetName];
        if (origProv?.id && !m.province.origIds.includes(origProv.id)) {
            m.province.origIds.push(origProv.id);
        }
        const items = grp?.items || grp?.devices || [];
        m.items.push(...items);
    });

    return merged;
}

export function mergeProvincesList2025(provinces = []) {
    if (!Array.isArray(provinces) || !provinces.length) return provinces;
    const byTarget = new Map();

    const stripPrefix = (s = '') => String(s).replace(/^(tỉnh|thành phố|tp\.?)\s+/i, '').trim();

    provinces.forEach((p) => {
        const rawName = p?.full_name || p?.name || '';
        const targetName = mapProvinceTo2025(rawName);
        const isPrimary = normProv(rawName) === normProv(targetName);
        const shortOldName = stripPrefix(rawName);
        if (!byTarget.has(targetName)) {
            byTarget.set(targetName, {
                ...p,
                name: targetName,
                full_name: targetName,
                origIds: p?.id ? [p.id] : [],
                mergedFromNames: !isPrimary && shortOldName ? [shortOldName] : [],
                districts: [...(p?.districts || [])],
            });
        } else {
            const existing = byTarget.get(targetName);
            if (isPrimary && p?.id) {
                existing.id = p.id;
            }
            if (!isPrimary && shortOldName && !existing.mergedFromNames.includes(shortOldName)) {
                existing.mergedFromNames.push(shortOldName);
            }
            if (p?.id && !existing.origIds.includes(p.id)) {
                existing.origIds.push(p.id);
            }
            const existingDistIds = new Set((existing.districts || []).map((d) => d.id));
            (p?.districts || []).forEach((d) => {
                if (!existingDistIds.has(d.id)) {
                    existing.districts.push(d);
                    existingDistIds.add(d.id);
                }
            });
        }
    });

    return Array.from(byTarget.values());
}

const PROVINCE_CODE_2025 = {
    'ha noi': '01', 'cao bang': '04', 'tuyen quang': '08', 'dien bien': '11',
    'lai chau': '12', 'son la': '14', 'lao cai': '15', 'thai nguyen': '19',
    'lang son': '20', 'quang ninh': '22', 'bac ninh': '24', 'phu tho': '25',
    'hai phong': '31', 'hung yen': '33', 'ninh binh': '37', 'thanh hoa': '38',
    'nghe an': '40', 'ha tinh': '42', 'quang tri': '44', 'hue': '46',
    'da nang': '48', 'quang ngai': '51', 'gia lai': '52', 'khanh hoa': '56',
    'dak lak': '66', 'lam dong': '68', 'dong nai': '75', 'ho chi minh': '79',
    'tay ninh': '80', 'dong thap': '82', 'vinh long': '86', 'an giang': '91',
    'can tho': '92', 'ca mau': '96',
};

export function getProvinceCode2025(name) {
    const key = normProv(mapProvinceTo2025(name));
    return PROVINCE_CODE_2025[key] || null;
}
