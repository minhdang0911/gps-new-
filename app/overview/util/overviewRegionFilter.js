import { findNearest } from '../../util/geo';
import { findDistrictForPoint } from '../../util/geoDistrict';
import { getCachedSpatialIndexSync } from '../../lib/spatial/spatialLoader';

/**
 * Resolve provinceId and districtId for a GPS point using exact VietNam63 polygon boundaries first,
 * falling back to nearest centroid only if the polygon index is not ready or point lies outside polygons.
 */
export function resolvePointRegion(lat, lon, provinces = [], districtList = null, targetProvinceId = null) {
    const latNum = Number(lat);
    const lonNum = Number(lon);
    if (lat == null || lon == null || !Number.isFinite(latNum) || !Number.isFinite(lonNum)) {
        return { provinceId: null, districtId: null };
    }

    const spatialReady = Boolean(getCachedSpatialIndexSync());
    const polyMatch = spatialReady
        ? findDistrictForPoint(latNum, lonNum, { provinceId: targetProvinceId })
        : null;

    if (polyMatch) {
        const provId = polyMatch.feature?.properties?.ma_tinh
            ? String(polyMatch.feature.properties.ma_tinh)
            : (targetProvinceId ? String(targetProvinceId) : null);
        return {
            provinceId: provId,
            districtId: polyMatch.id ? String(polyMatch.id) : null,
        };
    }

    let provinceId = targetProvinceId ? String(targetProvinceId) : null;
    if (!provinceId && provinces.length > 0) {
        const nearestProv = findNearest(latNum, lonNum, provinces);
        provinceId = nearestProv?.id ? String(nearestProv.id) : null;
    }

    let districtId = null;
    if (!spatialReady && districtList?.length) {
        const fallback = findDistrictForPoint(latNum, lonNum, { districtList, provinceId });
        districtId = fallback?.id ? String(fallback.id) : null;
    }

    return { provinceId, districtId };
}

export function filterDevicesByRegion(devices = [], regionFilter, provinces = [], cruiseByImei = {}) {
    if (!regionFilter?.checkedProvs?.size || !provinces.length) return devices;

    const checkedProvSet = new Set([...regionFilter.checkedProvs].map((id) => String(id)));

    return devices.filter((d) => {
        const cruise = cruiseByImei?.[d?.imei];
        if (cruise?.lat == null || cruise?.lon == null) return false;

        const resolved = resolvePointRegion(cruise.lat, cruise.lon, provinces);
        const provId = resolved.provinceId;
        if (!provId || !checkedProvSet.has(provId)) return false;

        const selectedDists = regionFilter.checkedDists?.[provId];
        if (!selectedDists || selectedDists.size === 0) return true;

        const selectedDistSet = new Set([...selectedDists].map((id) => String(id)));
        const spatialReady = Boolean(getCachedSpatialIndexSync());
        if (spatialReady) {
            return Boolean(resolved.districtId && selectedDistSet.has(resolved.districtId));
        }

        const distList = regionFilter.districtCache?.[provId];
        if (!distList?.length) return true;
        const distFallback = resolvePointRegion(cruise.lat, cruise.lon, provinces, distList, provId);
        return Boolean(distFallback.districtId && selectedDistSet.has(distFallback.districtId));
    });
}
