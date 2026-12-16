/**
 * @file RegionFilterPanel.jsx
 * @description Panel bộ lọc khu vực 63 tỉnh và quận huyện kết hợp xuất báo cáo Excel theo khu vực.
 */

'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { MapPin, X } from 'lucide-react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { getCachedSpatialIndexSync } from '../../lib/spatial/spatialLoader';
import { loadDistrictGeoJson } from '../../util/geoDistrict';
import { resolvePointRegion } from '../util/overviewRegionFilter';
import { exportByRegion } from '../useOverviewExcel';
import * as turf from '@turf/turf';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { getProvinceCode2025 } from '../util/mergeProvinces2025';
import RegionFilterTrigger from './RegionFilterTrigger';
import RegionProvinceList from './RegionProvinceList';
import RegionDistrictList from './RegionDistrictList';
import RegionFilterFooter from './RegionFilterFooter';

const DISTRICT_API = (provId) => `https://esgoo.net/api-tinhthanh/2/${provId}.htm`;

const isOnlineCruise = (c) => {
    if (!c) return false;
    const u = c.updatedAt || c.createdAt;
    return Boolean(u && Date.now() - new Date(u).getTime() < 24 * 60 * 60 * 1000);
};

export default function RegionFilterPanel({
    provinces = [],
    devices = [],
    cruiseByImei = {},
    onApply,
    disabled = false,
    isEn = false,
    isMerged2025 = false,
    setIsMerged2025,
}) {
    const t = (vi, en) => (isEn ? en : vi);
    const [open, setOpen] = useState(false);
    const [hoveredProv, setHoveredProv] = useState(null);
    const [checkedProvs, setCheckedProvs] = useState(new Set());
    const [districtCache, setDistrictCache] = useState({});
    const [checkedDists, setCheckedDists] = useState({});
    const [loadingDist, setLoadingDist] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [provSearch, setProvSearch] = useState('');
    const [distSearch, setDistSearch] = useState('');
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [appliedProvIds, setAppliedProvIds] = useState(new Set());
    const [spatialReady, setSpatialReady] = useState(() => Boolean(getCachedSpatialIndexSync()));

    const ref = useRef(null);
    const exportMenuRef = useRef(null);

    useClickOutside(ref, useCallback(() => setOpen(false), []), open);
    useClickOutside(exportMenuRef, useCallback(() => setShowExportMenu(false), []), showExportMenu);

    useEffect(() => {
        if (spatialReady) return undefined;
        let active = true;
        loadDistrictGeoJson().then((idx) => {
            if (active && idx) setSpatialReady(true);
        }).catch(() => {});
        return () => { active = false; };
    }, [spatialReady, open]);

    const deviceCountByProv = useMemo(() => {
        if (!provinces.length) return {};
        const rawCounts = {};
        devices.forEach((d) => {
            const cruise = cruiseByImei[d.imei];
            if (cruise?.lat == null || cruise?.lon == null) return;
            const { provinceId } = resolvePointRegion(cruise.lat, cruise.lon, provinces);
            if (provinceId) rawCounts[provinceId] = (rawCounts[provinceId] || 0) + 1;
        });
        if (!isMerged2025) return rawCounts;
        const mergedCounts = {};
        provinces.forEach((p) => {
            const ids = Array.isArray(p.origIds) && p.origIds.length ? p.origIds : [p.id];
            mergedCounts[p.id] = ids.reduce((sum, id) => sum + (rawCounts[id] || 0), 0);
        });
        return mergedCounts;
    }, [provinces, cruiseByImei, spatialReady, isMerged2025]);

    const distCacheKey = useCallback((provId) => `${isMerged2025 ? '2025_' : ''}${provId}`, [isMerged2025]);

    const districtDeviceCounts = useMemo(() => {
        if (!hoveredProv || !spatialReady) return {};
        const dists = districtCache[distCacheKey(hoveredProv.id)];
        if (!dists?.length) return {};
        const counts = {};
        if (isMerged2025 && dists[0]?._feature) {
            const targetIds = new Set((hoveredProv.origIds?.length ? hoveredProv.origIds : [hoveredProv.id]).map(String));
            const featuresWithBbox = dists.map((d) => ({
                id: d.id,
                f: d._feature,
                bbox: d._feature._bbox || (d._feature._bbox = turf.bbox(d._feature)),
            }));
            Object.values(cruiseByImei).forEach((cruise) => {
                if (cruise?.lat == null || cruise?.lon == null) return;
                const { provinceId } = resolvePointRegion(cruise.lat, cruise.lon, provinces, []);
                if (!targetIds.has(String(provinceId))) return;
                const lat = Number(cruise.lat);
                const lon = Number(cruise.lon);
                const pt = turf.point([lon, lat]);
                for (let i = 0; i < featuresWithBbox.length; i++) {
                    const { id, f, bbox } = featuresWithBbox[i];
                    if (lon < bbox[0] || lon > bbox[2] || lat < bbox[1] || lat > bbox[3]) continue;
                    try {
                        if (booleanPointInPolygon(pt, f)) {
                            counts[id] = (counts[id] || 0) + 1;
                            break;
                        }
                    } catch { /* ignore */ }
                }
            });
            return counts;
        }
        const hoveredId = String(hoveredProv.id);
        Object.values(cruiseByImei).forEach((cruise) => {
            if (cruise?.lat == null || cruise?.lon == null) return;
            const { provinceId, districtId } = resolvePointRegion(cruise.lat, cruise.lon, provinces, dists);
            if (provinceId !== hoveredId) return;
            if (districtId) counts[districtId] = (counts[districtId] || 0) + 1;
        });
        return counts;
    }, [hoveredProv, districtCache, distCacheKey, isMerged2025, cruiseByImei, provinces, spatialReady]);

    const handleHoverProv = async (prov) => {
        setHoveredProv(prov);
        setDistSearch('');
        const key = distCacheKey(prov.id);
        if (!districtCache[key]) {
            setLoadingDist(true);
            try {
                if (isMerged2025) {
                    const code = getProvinceCode2025(prov.full_name || prov.name || prov.id);
                    if (code) {
                        const cache = (window.__vn34WardsCache ||= {});
                        let geo = cache[code];
                        if (!geo) {
                            const res = await fetch(`https://tinhthanhpho.com/data/wards-${code}.geojson`);
                            geo = await res.json();
                            cache[code] = geo;
                        }
                        const wards = (geo?.features || []).map((f, idx) => {
                            const props = f.properties || {};
                            const name = props.ten_xa || props.full_name || props.name || `Phường/Xã ${idx + 1}`;
                            const id = String(props.ma_xa || props.code || name);
                            return { id, full_name: name, name, _feature: f };
                        });
                        setDistrictCache((prev) => ({ ...prev, [key]: wards }));
                    }
                } else {
                    const res = await fetch(DISTRICT_API(prov.id));
                    const data = await res.json();
                    setDistrictCache((prev) => ({ ...prev, [key]: data.data || [] }));
                }
            } catch (e) {
                console.error(e);
            } finally {
                setLoadingDist(false);
            }
        }
    };

    const toggleProv = (provId) => {
        setCheckedProvs((prev) => {
            const next = new Set(prev);
            if (next.has(provId)) next.delete(provId); else next.add(provId);
            return next;
        });
    };

    const toggleDist = (provId, distId) => {
        if (!checkedProvs.has(provId)) setCheckedProvs((prev) => new Set([...prev, provId]));
        setCheckedDists((prev) => {
            const set = new Set(prev[provId] || []);
            if (set.has(distId)) set.delete(distId); else set.add(distId);
            return { ...prev, [provId]: set };
        });
    };

    const handleApply = () => {
        const hasFilter = checkedProvs.size > 0;
        setAppliedProvIds(new Set(checkedProvs));
        onApply(hasFilter ? { checkedProvs: new Set(checkedProvs), checkedDists: { ...checkedDists }, districtCache } : null);
        setOpen(false);
    };

    const handleReset = () => {
        setCheckedProvs(new Set());
        setCheckedDists({});
        setAppliedProvIds(new Set());
        onApply(null);
        setOpen(false);
    };

    const handleRemoveTag = (e, provId) => {
        e.stopPropagation();
        const nextApplied = new Set(appliedProvIds);
        nextApplied.delete(provId);
        setAppliedProvIds(nextApplied);

        const nextChecked = new Set(checkedProvs);
        nextChecked.delete(provId);
        setCheckedProvs(nextChecked);

        setCheckedDists((prev) => { const n = { ...prev }; delete n[provId]; return n; });
        if (nextApplied.size === 0) onApply(null);
        else {
            const nextDists = { ...checkedDists };
            delete nextDists[provId];
            onApply({ checkedProvs: nextChecked, checkedDists: nextDists, districtCache });
        }
    };

    const handleExport = async (mode = 'all') => {
        if (!checkedProvs.size) return;
        setExporting(true);
        setShowExportMenu(false);
        try {
            const toExport = mode === 'online'
                ? devices.filter((d) => isOnlineCruise(cruiseByImei[d.imei]))
                : mode === 'offline' ? devices.filter((d) => !isOnlineCruise(cruiseByImei[d.imei])) : devices;
            for (const provId of checkedProvs) {
                const prov = provinces.find((p) => p.id === provId);
                if (!prov) continue;
                const dists = checkedDists[provId];
                if (dists && dists.size > 0) {
                    for (const distId of dists) {
                        const dist = (districtCache[provId] || []).find((d) => d.id === distId);
                        if (dist) await exportByRegion({ devices: toExport, cruiseByImei, province: prov, district: { properties: { ma_huyen: dist.id, ten_huyen: dist.name, loai: dist.full_name?.split(' ')[0] || '' } }, provinces, isEn });
                    }
                } else {
                    await exportByRegion({ devices: toExport, cruiseByImei, province: prov, district: null, provinces, isEn });
                }
            }
        } finally { setExporting(false); }
    };

    return (
        <div ref={ref} style={{ position: 'relative' }}>
            <RegionFilterTrigger
                provinces={provinces}
                appliedProvIds={appliedProvIds}
                onToggleOpen={() => setOpen((o) => !o)}
                onRemoveTag={handleRemoveTag}
                disabled={disabled}
                exporting={exporting}
                isEn={isEn}
            />

            {open && (
                <div className="ov-region-panel">
                    <div style={{ padding: '10px 15px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc', flexShrink: 0 }}>
                        <span style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <MapPin size={14} color="#0f766e" /> {t('Lọc & xuất theo khu vực', 'Filter & Export by Region')}
                        </span>
                        <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 2, display: 'flex', alignItems: 'center' }}>
                            <X size={16} />
                        </button>
                    </div>
                    {setIsMerged2025 && (
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 12,
                                padding: '8px 14px',
                                borderBottom: '1px solid #f1f5f9',
                                background: '#f8fafc',
                                fontSize: 12,
                            }}
                        >
                            <span style={{ color: '#64748b', fontWeight: 500 }}>
                                {t('Tìm theo:', 'Search by:')}
                            </span>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: !isMerged2025 ? '#0f172a' : '#64748b', fontWeight: !isMerged2025 ? 600 : 400 }}>
                                <input
                                    type="radio"
                                    name="ov-region-mode"
                                    checked={!isMerged2025}
                                    onChange={() => setIsMerged2025(false)}
                                />
                                <span>{t('Tỉnh, Quận/huyện cũ', 'Old Province, District')}</span>
                            </label>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: isMerged2025 ? '#0f172a' : '#64748b', fontWeight: isMerged2025 ? 600 : 400 }}>
                                <input
                                    type="radio"
                                    name="ov-region-mode"
                                    checked={isMerged2025}
                                    onChange={() => setIsMerged2025(true)}
                                />
                                <span>{t('Tỉnh, Phường/xã sau 1/7/2025', 'New Province, Ward (2025)')}</span>
                                <span style={{ padding: '1px 6px', borderRadius: 999, background: '#2563eb', color: '#fff', fontSize: 10, fontWeight: 600 }}>
                                    {t('Mới', 'New')}
                                </span>
                            </label>
                        </div>
                    )}

                    <div className="ov-region-body">
                        <RegionProvinceList
                            provinces={provinces}
                            hoveredProv={hoveredProv}
                            checkedProvs={checkedProvs}
                            checkedDists={checkedDists}
                            deviceCountByProv={deviceCountByProv}
                            searchValue={provSearch}
                            onSearchChange={setProvSearch}
                            onSelectProv={handleHoverProv}
                            onToggleProv={toggleProv}
                            isEn={isEn}
                        />
                        <RegionDistrictList
                            hoveredProv={hoveredProv}
                            districts={hoveredProv ? (districtCache[distCacheKey(hoveredProv.id)] || []) : []}
                            checkedProvs={checkedProvs}
                            checkedDists={checkedDists}
                            districtDeviceCounts={districtDeviceCounts}
                            loadingDist={loadingDist || !spatialReady}
                            searchValue={distSearch}
                            onSearchChange={setDistSearch}
                            onToggleAllProv={() => { toggleProv(hoveredProv.id); setCheckedDists((prev) => ({ ...prev, [hoveredProv.id]: new Set() })); }}
                            onToggleDist={toggleDist}
                            isMerged2025={isMerged2025}
                            isEn={isEn}
                        />
                    </div>

                    <RegionFilterFooter
                        checkedCount={checkedProvs.size}
                        exporting={exporting}
                        showExportMenu={showExportMenu}
                        exportMenuRef={exportMenuRef}
                        onReset={handleReset}
                        onToggleExportMenu={() => setShowExportMenu((m) => !m)}
                        onExport={handleExport}
                        onApply={handleApply}
                        isEn={isEn}
                    />
                </div>
            )}
        </div>
    );
}
