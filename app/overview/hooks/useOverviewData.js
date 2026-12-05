/**
 * @file useOverviewData.js
 * @description Hook quản trị dữ liệu, bộ lọc phân cấp và trạng thái thời gian thực cho trang Overview.
 */

'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { getDevices } from '../../lib/api/devices';
import {
    getSharedPaygpsExpMap,
    getCachedPaygpsExpMap,
} from '../../lib/api/paygps';
import { getCachedDevices, setCachedDevices, subscribeDevicesSync } from '../../util/deviceCache';
import api from '../../lib/api/axios';
import { useAuthStore } from '../../stores/authStore';
import { findNearest } from '../../util/geo';
import { findDistrictForPoint } from '../../util/geoDistrict';
import { exportOverviewExcel } from '../useOverviewExcel';
import { getExpirationStatus, matchesPeriodKey, summarizeExpirations, toLocalDateKey } from '../util/expirationStats';
import { loadOverviewIdbCache, saveOverviewIdbCache } from '../util/overviewIdbCache';
import {
    MAX_DEVICE_LIMIT,
    ONLINE_THRESHOLD_MS,
    OVERVIEW_AUTO_REFRESH_MS,
} from '../../lib/constants';

const PROVINCE_API = 'https://esgoo.net/api-tinhthanh/1/0.htm';
const CRUISE_CACHE_KEY = 'iky_overview_cruise_v1';

function getCachedCruiseMap() {
    if (typeof window === 'undefined') return {};
    try {
        const raw = sessionStorage.getItem(CRUISE_CACHE_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

export function useOverviewData() {
    const [devices, setDevices] = useState(() => getCachedDevices());
    const [expByImei, setExpByImei] = useState(() => getCachedPaygpsExpMap());
    const [cruiseByImei, setCruiseByImei] = useState(() => getCachedCruiseMap());
    const [provinces, setProvinces] = useState([]);
    const [loading, setLoading] = useState(() => getCachedDevices().length === 0);
    const [refreshing, setRefreshing] = useState(false);
    const [lastUpdated, setLastUpdated] = useState(null);
    const [fullscreen, setFullscreen] = useState(false);

    const [mapFilter, setMapFilter] = useState('all');
    const [expDateFilter, setExpDateFilter] = useState('');
    const [expStatusFilter, setExpStatusFilter] = useState('all');
    const [distributorFilter, setDistributorFilter] = useState(null);
    const [regionFilter, setRegionFilter] = useState(null);
    const [drillDevices, setDrillDevices] = useState(null);
    const [highlightDevice, setHighlightDevice] = useState(null);
    const [viewMode, setViewMode] = useState('map');
    const hasLiveFetchRef = useRef(false);

    const pathname = usePathname();
    const user = useAuthStore((s) => s.user);

    const isAdmin = useMemo(() => {
        const role = user?.position || user?.role || (typeof window !== 'undefined' ? localStorage.getItem('user_role') : '');
        return ['admin', 'superadmin', 'manager'].includes(String(role).toLowerCase());
    }, [user]);

    const isEn = useMemo(() => {
        const segments = pathname.split('/').filter(Boolean);
        if (segments[segments.length - 1] === 'en') return true;
        if (typeof window !== 'undefined') return localStorage.getItem('iky_lang') === 'en';
        return false;
    }, [pathname]);

    // Fullscreen listeners
    useEffect(() => {
        const handleFsChange = () => setFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    const toggleFullscreen = useCallback(() => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
        } else {
            document.exitFullscreen().catch(() => {});
        }
    }, []);

    // Tải dữ liệu thiết bị và cruise
    const fetchAll = useCallback(async (silent = false, forceExp = false) => {
        const hasCache = getCachedDevices().length > 0;
        if (!silent && !hasCache) setLoading(true);
        else setRefreshing(true);
        try {
            const [devRes, cruiseRes, expRes] = await Promise.all([
                getDevices({ limit: MAX_DEVICE_LIMIT }),
                api.get('last-cruise-list'),
                getSharedPaygpsExpMap({ force: forceExp }).catch(() => ({ configured: false, map: {} })),
            ]);
            const devList = devRes?.devices || devRes?.data || [];
            const cruiseList = cruiseRes?.data?.data || [];
            if (devList.length) setCachedDevices(devList);

            if (expRes?.configured && expRes.map) {
                setExpByImei(expRes.map);
            }

            const byImei = {};
            cruiseList.forEach((c) => {
                const imei = c.dev || c.imei;
                if (imei) byImei[imei] = c;
            });

            hasLiveFetchRef.current = true;
            setDevices(devList);
            setCruiseByImei(byImei);
            try { sessionStorage.setItem(CRUISE_CACHE_KEY, JSON.stringify(byImei)); } catch {}
            saveOverviewIdbCache({ devices: devList, cruiseByImei: byImei });
            setLastUpdated(new Date());
        } catch (e) {
            console.error('[useOverviewData] Fetch error:', e);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    // Khởi tạo và auto refresh 5 phút
    useEffect(() => {
        const missingDevices = devices.length === 0;
        const missingCruise = Object.keys(cruiseByImei).length === 0;
        if (missingDevices || missingCruise) {
            loadOverviewIdbCache().then((cached) => {
                if (hasLiveFetchRef.current || !cached) return;
                if (missingDevices && cached.devices?.length) {
                    setDevices(cached.devices);
                    setLoading(false);
                }
                if (missingCruise && Object.keys(cached.cruiseByImei || {}).length) {
                    setCruiseByImei(cached.cruiseByImei);
                }
            });
        }
        fetchAll(!missingDevices);
        const cached = localStorage.getItem('iky_provinces_cache');
        if (cached) {
            try { setProvinces(JSON.parse(cached)); } catch (_) {}
        } else {
            fetch(PROVINCE_API).then((r) => r.json()).then((d) => {
                if (d.data?.length) {
                    setProvinces(d.data);
                    localStorage.setItem('iky_provinces_cache', JSON.stringify(d.data));
                }
            }).catch(() => {});
        }

        const unsubSync = subscribeDevicesSync(() => fetchAll(true, false));
        const id = setInterval(() => fetchAll(true, true), OVERVIEW_AUTO_REFRESH_MS);
        return () => {
            clearInterval(id);
            unsubSync();
        };
    }, []);

    // Bảng băm Online Map: tra cứu O(1)
    const onlineMap = useMemo(() => {
        const map = new Map();
        const now = Date.now();
        for (const imei in cruiseByImei) {
            const c = cruiseByImei[imei];
            const updated = c?.updatedAt || c?.createdAt;
            if (updated && now - new Date(updated).getTime() < ONLINE_THRESHOLD_MS) {
                map.set(imei, true);
            }
        }
        return map;
    }, [cruiseByImei]);

    const devicesWithExp = useMemo(
        () =>
            devices.map((d) => {
                const expInfo = d?.imei ? expByImei[String(d.imei).trim()] : null;
                return {
                    ...d,
                    date_exp: expInfo?.date_exp || d?.date_exp || null,
                    paygps_active: expInfo?.active ?? null,
                };
            }),
        [devices, expByImei]
    );

    const { distributorOptions, distributorStats } = useMemo(() => {
        if (!isAdmin || !devicesWithExp.length) {
            return { distributorOptions: [], distributorStats: [] };
        }
        const optMap = new Map();
        const statsMap = new Map();
        const unassignedLabel = isEn ? 'Unassigned' : 'Chưa phân đại lý';
        for (let i = 0; i < devicesWithExp.length; i++) {
            const d = devicesWithExp[i];
            const dist = d.distributor_id;
            if (dist?._id && !optMap.has(dist._id)) {
                optMap.set(dist._id, { value: dist._id, label: dist.name || dist.username || dist._id });
            }
            const id = dist?._id || '__none__';
            let entry = statsMap.get(id);
            if (!entry) {
                const label = dist?.name || dist?.username || (dist ? dist._id : unassignedLabel);
                entry = { id, label, total: 0, online: 0 };
                statsMap.set(id, entry);
            }
            entry.total++;
            if (onlineMap.get(d.imei)) entry.online++;
        }
        return {
            distributorOptions: [...optMap.values()].sort((a, b) => a.label.localeCompare(b.label, 'vi')),
            distributorStats: [...statsMap.values()]
                .map((e) => ({ ...e, offline: e.total - e.online }))
                .sort((a, b) => b.total - a.total),
        };
    }, [devicesWithExp, onlineMap, isAdmin, isEn]);

    const filteredByMap = useMemo(() => {
        if (mapFilter === 'online') return devicesWithExp.filter((d) => onlineMap.get(d.imei));
        if (mapFilter === 'offline') return devicesWithExp.filter((d) => !onlineMap.get(d.imei));
        if (mapFilter === 'expired' || mapFilter === 'soon') {
            return devicesWithExp.filter((d) => d?.date_exp && getExpirationStatus(d.date_exp).status === mapFilter);
        }
        if (mapFilter === 'exp') {
            return devicesWithExp.filter((d) => {
                if (!d?.date_exp) return false;
                if (expDateFilter && !matchesPeriodKey(toLocalDateKey(d.date_exp), expDateFilter)) return false;
                if (expStatusFilter === 'expiring') {
                    const { status } = getExpirationStatus(d.date_exp);
                    return status === 'expired' || status === 'soon';
                }
                if (expStatusFilter !== 'all') {
                    return getExpirationStatus(d.date_exp).status === expStatusFilter;
                }
                return true;
            });
        }
        return devicesWithExp;
    }, [devicesWithExp, onlineMap, mapFilter, expDateFilter, expStatusFilter]);

    const filteredByDistributor = useMemo(() => {
        if (!distributorFilter) return filteredByMap;
        return filteredByMap.filter((d) => d.distributor_id?._id === distributorFilter);
    }, [filteredByMap, distributorFilter]);

    const regionFilteredDevices = useMemo(() => {
        if (!regionFilter || !regionFilter.checkedProvs.size || !provinces.length) return filteredByDistributor;
        return filteredByDistributor.filter((d) => {
            const cruise = cruiseByImei[d.imei];
            if (!cruise?.lat || !cruise?.lon) return false;
            const res = findDistrictForPoint(cruise.lat, cruise.lon);
            let provId = res?.feature?.properties?.ma_tinh ? String(res.feature.properties.ma_tinh) : null;
            let provFullName = null;
            if (!provId) {
                const nearest = findNearest(cruise.lat, cruise.lon, provinces);
                if (nearest) { provId = nearest.id; provFullName = nearest.full_name; }
            } else {
                provFullName = provinces.find((x) => String(x.id) === provId)?.full_name;
            }
            if (!provId || !regionFilter.checkedProvs.has(provId)) return false;
            const selectedDists = regionFilter.checkedDists?.[provId];
            if (!selectedDists || selectedDists.size === 0) return true;
            const distList = regionFilter.districtCache?.[provId];
            if (!distList?.length) return true;
            const distRes = findDistrictForPoint(cruise.lat, cruise.lon, { districtList: distList, provinceId: provId, provinceName: provFullName });
            return Boolean(distRes?.id && selectedDists.has(distRes.id));
        });
    }, [filteredByDistributor, regionFilter, provinces, cruiseByImei]);

    const displayDevices = regionFilter?.checkedProvs?.size ? regionFilteredDevices : filteredByDistributor;
    const statDevices = drillDevices ?? displayDevices;

    const displayTotal = statDevices.length;
    const displayOnline = useMemo(() => statDevices.filter((d) => onlineMap.get(d.imei)).length, [statDevices, onlineMap]);
    const displayOffline = displayTotal - displayOnline;
    const expSummary = useMemo(() => summarizeExpirations(statDevices), [statDevices]);
    const totalTrackedExp = useMemo(() => devicesWithExp.filter((d) => Boolean(d?.date_exp)).length, [devicesWithExp]);
    const displayExpiring = expSummary.expiredCount + expSummary.soonCount;
    const totalDevices = devicesWithExp.length;

    const toggleFilter = useCallback((modeOrUpdater) => {
        setMapFilter((cur) => {
            const next =
                typeof modeOrUpdater === 'function'
                    ? modeOrUpdater(cur)
                    : cur === modeOrUpdater
                        ? 'all'
                        : modeOrUpdater;
            if (next !== 'exp') {
                setExpDateFilter('');
                setExpStatusFilter('all');
            } else if (cur !== 'exp') {
                setExpDateFilter('');
                setExpStatusFilter('expiring');
            }
            return next;
        });
    }, []);

    const applyExpMapFilter = useCallback(({ dateKey = '', status = 'all' } = {}) => {
        setExpDateFilter(dateKey);
        setExpStatusFilter(status);
        setMapFilter('exp');
    }, []);

    const handleExport = (mode) => {
        let regionLabel = null;
        if (regionFilter?.checkedProvs?.size) {
            regionLabel = [...regionFilter.checkedProvs].map((id) => provinces.find((p) => p.id === id)?.full_name || id).join(', ');
        }
        const distName = distributorFilter ? distributorOptions.find((o) => o.value === distributorFilter)?.label : null;
        exportOverviewExcel({
            devices: regionFilter?.checkedProvs?.size ? regionFilteredDevices : filteredByDistributor,
            cruiseByImei,
            mode,
            regionLabel,
            distributorName: distName,
            provinces,
            isEn,
        });
    };

    return {
        devices: devicesWithExp, cruiseByImei, provinces, loading, refreshing, lastUpdated, fullscreen,
        mapFilter, setMapFilter, toggleFilter, expDateFilter, expStatusFilter, applyExpMapFilter,
        distributorFilter, setDistributorFilter,
        regionFilter, setRegionFilter, drillDevices, setDrillDevices, highlightDevice,
        setHighlightDevice, viewMode, setViewMode, isAdmin, isEn, onlineMap,
        distributorOptions, distributorStats, filteredDevices: filteredByDistributor,
        regionFilteredDevices, displayDevices, statDevices, displayTotal, displayOnline,
        displayOffline, displayExpiring, expSummary, totalTrackedExp, totalDevices, toggleFullscreen, fetchAll, handleExport,
    };
}
