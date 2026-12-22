/**
 * @file VietnamMapDrillDown.jsx
 * @description Component bản đồ phân cấp hành chính 3 tầng (Cả nước -> Tỉnh -> Quận -> Xe).
 */

'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useLeafletOverviewMap } from './hooks/useLeafletOverviewMap';
import { getProvinceCode2025 } from './util/mergeProvinces2025';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import * as turf from '@turf/turf';
import { mergeProvinceGroups2025 } from './util/mergeProvinces2025';
import { useProvinceDevices } from './hooks/useProvinceDevices';
import { useSpatialDistrict } from '../lib/spatial/useSpatialDistrict';
import DevicePopup from './components/DevicePopup';
import MapLegend from './components/MapLegend';
import ZoneStatsPanel from './components/ZoneStatsPanel';
import { MapBreadcrumb, ZoomControl, ResetViewBtn, FitViewBtn } from './components/MapControls';
import { drawProvinceClusters, drawDistrictClusters, drawIndividualDevicePins } from './components/MapPinDrawer';
import { buildDeviceZoneRows, buildZoneStats, collectDeviceCoords, fitBoundsAvoidingPanel } from './util/overviewMapHelpers';

export default function VietnamMapDrillDown({
    devices = [],
    cruiseByImei = {},
    height = 580,
    fullscreen = false,
    forceAllDevices = false,
    highlightDevice = null,
    onDrillChange = null,
    isEn = false,
    isMerged2025 = false,
}) {
    const mapContainerRef = useRef(null);
    const [level, setLevel] = useState('province');
    const {
        L, leafletMap, markersLayer, isMobile, showTileLayer, hideTileLayer, fitToVietnam, focusProvince, updateChoropleth,
    } = useLeafletOverviewMap(mapContainerRef, { fullscreen, isProvinceRoot: level === 'province' && !forceAllDevices, isMerged2025 });

    const { provinces, provinceGroups } = useProvinceDevices(devices, cruiseByImei, isMerged2025);

    useEffect(() => {
        if (!updateChoropleth) return;
        const list = Object.entries(provinceGroups || {}).map(([name, g]) => ({
            name,
            total: g?.total || 0,
            online: g?.online || 0,
            offline: g?.offline || 0,
        }));
        updateChoropleth(list, level === 'province' && !forceAllDevices);
    }, [updateChoropleth, provinceGroups, level, forceAllDevices, isMerged2025, leafletMap]);
    const { initSpatialIndex, groupProvinceVehicles } = useSpatialDistrict();
    const lastFittedProvinceIdRef = useRef(null);
    const wasForceAllRef = useRef(false);
    const [selectedProvince, setSelectedProvince] = useState(null);
    const [selectedDistrict, setSelectedDistrict] = useState(null);
    const [popupDevice, setPopupDevice] = useState(null);
    const [popupCruise, setPopupCruise] = useState(null);

    const provinceDevices = useMemo(
        () => (selectedProvince ? (provinceGroups[selectedProvince.id]?.items?.map((x) => x.device) || []) : []),
        [selectedProvince, provinceGroups]
    );

    const [wardsGeo2025, setWardsGeo2025] = useState(null);

    useEffect(() => {
        if (!isMerged2025 || !selectedProvince) {
            setWardsGeo2025(null);
            return;
        }
        const code = getProvinceCode2025(selectedProvince.full_name || selectedProvince.name || selectedProvince.id);
        if (!code) {
            setWardsGeo2025(null);
            return;
        }
        const cache = (window.__vn34WardsCache ||= {});
        if (cache[code]) {
            setWardsGeo2025(cache[code]);
            return;
        }
        let cancelled = false;
        fetch(`https://tinhthanhpho.com/data/wards-${code}.geojson`)
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (data) cache[code] = data;
                if (!cancelled) setWardsGeo2025(data);
            })
            .catch(() => {
                if (!cancelled) setWardsGeo2025(null);
            });
        return () => {
            cancelled = true;
        };
    }, [isMerged2025, selectedProvince]);

    useEffect(() => {
        setSelectedProvince(null);
        setSelectedDistrict(null);
        setLevel('province');
        hideTileLayer?.();
        fitToVietnam?.(true);
    }, [isMerged2025]);

    const districtGroups = useMemo(() => {
        if (!selectedProvince || !devices.length) return {};
        if (isMerged2025 && wardsGeo2025?.features?.length) {
            const groups = {};
            const featuresWithBbox = wardsGeo2025.features.map((f) => ({
                f,
                bbox: f._bbox || (f._bbox = turf.bbox(f)),
            }));
            provinceDevices.forEach((d) => {
                const cruise = cruiseByImei[d.imei];
                const lat = Number(cruise?.lat);
                const lon = Number(cruise?.lon);
                if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
                const pt = turf.point([lon, lat]);
                let matched = null;
                for (let i = 0; i < featuresWithBbox.length; i++) {
                    const { f, bbox } = featuresWithBbox[i];
                    if (lon < bbox[0] || lon > bbox[2] || lat < bbox[1] || lat > bbox[3]) continue;
                    try {
                        if (booleanPointInPolygon(pt, f)) {
                            matched = f;
                            break;
                        }
                    } catch {
                        // ignore
                    }
                }
                const props = matched?.properties || {};
                const wid = props.code || props.name || 'other';
                const wname = props.name || (isEn ? 'Other' : 'Khác');
                if (!groups[wid]) {
                    let cLat = lat;
                    let cLon = lon;
                    if (matched) {
                        try {
                            const c = turf.centerOfMass(matched);
                            [cLon, cLat] = c.geometry.coordinates;
                        } catch {
                            // fallback
                        }
                    }
                    groups[wid] = {
                        district: {
                            id: wid,
                            name: wname,
                            full_name: wname,
                            latitude: cLat,
                            longitude: cLon,
                        },
                        items: [],
                    };
                }
                groups[wid].items.push({ device: d, cruise });
            });
            return groups;
        }
        const ids = Array.isArray(selectedProvince.origIds) && selectedProvince.origIds.length
            ? selectedProvince.origIds
            : [selectedProvince.id];
        const combined = {};
        ids.forEach((pid) => {
            const grp = groupProvinceVehicles(provinceDevices, cruiseByImei, pid);
            Object.assign(combined, grp);
        });
        return combined;
    }, [selectedProvince, provinceDevices, devices.length, cruiseByImei, groupProvinceVehicles, isMerged2025, wardsGeo2025, isEn]);

    const activeDistrictDevices = useMemo(() => {
        if (!selectedDistrict || !selectedProvince) return [];
        const districtKey = String(selectedDistrict.id || selectedDistrict.properties?.ma_huyen || '');
        const group = districtGroups[districtKey];
        return group && Array.isArray(group.items) ? group.items.map((x) => x.device) : [];
    }, [selectedDistrict, selectedProvince, districtGroups]);

    useEffect(() => {
        if (!onDrillChange) return;
        if (level === 'province') onDrillChange(null);
        else if (level === 'district') onDrillChange(provinceDevices);
        else if (level === 'device') onDrillChange(activeDistrictDevices);
    }, [level, onDrillChange, provinceDevices, activeDistrictDevices]);

    const focusDeviceOnMap = useCallback((device, cruise = null) => {
        if (!device) return;
        const targetCruise = cruise || cruiseByImei?.[device.imei] || null;
        showTileLayer();
        setPopupDevice(device);
        setPopupCruise(targetCruise);
        const lat = Number(targetCruise?.lat);
        const lon = Number(targetCruise?.lon);
        if (leafletMap && Number.isFinite(lat) && Number.isFinite(lon)) {
            fitBoundsAvoidingPanel(leafletMap, [[lat, lon]], { isMobile, singleZoom: 16 });
        }
    }, [cruiseByImei, showTileLayer, leafletMap, isMobile]);

    const focusProvinceView = useCallback((prov, clusterBounds = null) => {
        if (!leafletMap || !prov) return;
        focusProvince?.(prov);
        lastFittedProvinceIdRef.current = prov.id;
        const provItems = provinceGroups[prov.id]?.items?.map((x) => x.device) || [];
        const deviceCoords = collectDeviceCoords(provItems, cruiseByImei);
        if (fitBoundsAvoidingPanel(leafletMap, deviceCoords.length ? deviceCoords : clusterBounds, { isMobile, maxZoom: 13.5, singleZoom: 15 })) {
            return;
        }
        const lat = parseFloat(prov.latitude);
        const lon = parseFloat(prov.longitude);
        if (!isNaN(lat) && !isNaN(lon)) leafletMap.setView([lat, lon], 11.5, { animate: true });
    }, [leafletMap, focusProvince, provinceGroups, cruiseByImei, isMobile]);

    const handleSelectProvince = useCallback((province) => {
        setSelectedProvince(province);
        setSelectedDistrict(null);
        setPopupDevice(null);
        showTileLayer();
        initSpatialIndex();
        setLevel('district');
        focusProvinceView(province);
    }, [showTileLayer, initSpatialIndex, focusProvinceView]);

    const handleSelectDistrict = useCallback((district, fallbackCoords, groupDevices = null) => {
        setSelectedDistrict(district);
        setLevel('device');
        showTileLayer();
        const key = String(district?.id || district?.properties?.ma_huyen || '');
        const items = groupDevices || districtGroups[key]?.items?.map((x) => x.device) || [];
        const coords = collectDeviceCoords(items, cruiseByImei);
        const targets = coords.length ? coords : (fallbackCoords ? [fallbackCoords] : []);
        fitBoundsAvoidingPanel(leafletMap, targets, { isMobile, maxZoom: 15.5, singleZoom: 16 });
        if (items.length === 1) {
            setPopupDevice(items[0]);
            setPopupCruise(cruiseByImei[items[0].imei] || null);
        } else {
            setPopupDevice(null);
        }
    }, [districtGroups, cruiseByImei, leafletMap, isMobile, showTileLayer]);

    const handleBackToProvince = useCallback(() => {
        setLevel('district');
        setSelectedDistrict(null);
        setPopupDevice(null);
        focusProvinceView(selectedProvince);
    }, [selectedProvince, focusProvinceView]);

    const handleGoRoot = useCallback(() => {
        lastFittedProvinceIdRef.current = null;
        setLevel('province');
        setSelectedProvince(null);
        setSelectedDistrict(null);
        setPopupDevice(null);
        hideTileLayer();
        fitToVietnam();
    }, [hideTileLayer, fitToVietnam]);

    const visibleDevicesForFit = useMemo(() => {
        if (forceAllDevices) return devices;
        if (level === 'device') return activeDistrictDevices;
        if (level === 'district') return provinceDevices;
        return devices;
    }, [forceAllDevices, level, devices, activeDistrictDevices, provinceDevices]);

    const handleFitVisible = useCallback(() => {
        if (!leafletMap) return;
        if (level === 'province' && !forceAllDevices) {
            fitToVietnam();
            return;
        }
        const coords = collectDeviceCoords(visibleDevicesForFit, cruiseByImei);
        if (coords.length > 0) {
            if (devices.length <= 50 || highlightDevice) showTileLayer();
            else hideTileLayer();
            fitBoundsAvoidingPanel(leafletMap, coords, { isMobile, maxZoom: 15.5, singleZoom: 15.5 });
        }
    }, [leafletMap, level, forceAllDevices, visibleDevicesForFit, cruiseByImei, isMobile, fitToVietnam, showTileLayer]);

    const handlePinSelect = useCallback((d, c) => { setPopupDevice(d); setPopupCruise(c); }, []);

    useEffect(() => {
        if (!L || !markersLayer) return;
        let rafId = 0;
        if (forceAllDevices) {
            wasForceAllRef.current = true;
            if (devices.length <= 50 || highlightDevice) showTileLayer();
            else hideTileLayer();
            const bounds = drawIndividualDevicePins(L, markersLayer, devices, cruiseByImei, handlePinSelect);
            if (!highlightDevice) {
                const vnBounds = (bounds || []).filter(([la, lo]) => la >= 8.1 && la <= 23.5 && lo >= 102.1 && lo <= 109.6);
                if (vnBounds.length > 0 && vnBounds.length <= 50) {
                    fitBoundsAvoidingPanel(leafletMap, vnBounds, { isMobile, maxZoom: 15.5, singleZoom: 15.5 });
                } else {
                    fitToVietnam(false);
                }
                rafId = requestAnimationFrame(() => {
                    setPopupDevice(devices.length === 1 ? devices[0] : null);
                    setPopupCruise(devices.length === 1 ? (cruiseByImei[devices[0].imei] || null) : null);
                });
            }
            return () => { if (rafId) cancelAnimationFrame(rafId); };
        }
        if (wasForceAllRef.current) {
            wasForceAllRef.current = false;
            rafId = requestAnimationFrame(() => { setPopupDevice(null); setPopupCruise(null); });
            if (level === 'province') { hideTileLayer(); fitToVietnam(); }
        }
        if (level === 'province') drawProvinceClusters(L, markersLayer, provinceGroups, handleSelectProvince);
        else if (level === 'district') {
            const bounds = drawDistrictClusters(L, markersLayer, districtGroups, handleSelectDistrict);
            if (selectedProvince && lastFittedProvinceIdRef.current !== selectedProvince.id) focusProvinceView(selectedProvince, bounds);
        } else if (level === 'device') {
            drawIndividualDevicePins(L, markersLayer, activeDistrictDevices, cruiseByImei, handlePinSelect);
        }
        return () => { if (rafId) cancelAnimationFrame(rafId); };
    }, [L, markersLayer, level, selectedProvince, provinceGroups, districtGroups, activeDistrictDevices, forceAllDevices, devices, cruiseByImei, handlePinSelect, handleSelectProvince, handleSelectDistrict, showTileLayer, hideTileLayer, fitToVietnam, leafletMap, focusProvinceView, isMobile, highlightDevice]);

    useEffect(() => {
        if (!highlightDevice || !L || !leafletMap) return;
        const timer = setTimeout(() => focusDeviceOnMap(highlightDevice), 60);
        return () => clearTimeout(timer);
    }, [highlightDevice, L, leafletMap, focusDeviceOnMap]);

    const zoneStats = useMemo(
        () => buildZoneStats(level === 'province' ? provinceGroups : districtGroups, level === 'province'),
        [level, provinceGroups, districtGroups]
    );

    const panelDeviceRows = useMemo(() => {
        if (!forceAllDevices && level === 'province' && devices.length > 50) return [];
        const src = forceAllDevices ? devices : (level === 'device' ? activeDistrictDevices : provinceDevices);
        return buildDeviceZoneRows(src, cruiseByImei);
    }, [forceAllDevices, level, devices, activeDistrictDevices, provinceDevices, cruiseByImei]);

    const handleZoneClick = useCallback((z) => {
        if (level === 'province') {
            const prov = provinces.find((p) => p.id === z.id);
            if (prov) handleSelectProvince(prov);
            return;
        }
        if (level !== 'district') return;
        const group = districtGroups[z.groupKey] || districtGroups[z.id];
        const dist = group?.districtInfo || group?.district;
        const items = group?.items?.map((x) => x.device) || [];
        if (!dist && !items.length) return;
        const lat = dist?.centroid?.latitude ?? group?.items?.[0]?.cruise?.lat;
        const lon = dist?.centroid?.longitude ?? group?.items?.[0]?.cruise?.lon;
        handleSelectDistrict(dist || { id: z.id, name: z.name }, lat != null && lon != null ? [lat, lon] : null, items);
    }, [level, provinces, districtGroups, handleSelectProvince, handleSelectDistrict]);

    return (
        <div style={{ position: 'relative', width: '100%', height: fullscreen ? '100%' : height, overflow: 'hidden' }}>
            <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
            <MapBreadcrumb province={selectedProvince} district={selectedDistrict} onClickRoot={handleGoRoot} onClickProvince={handleBackToProvince} />
            <ZoomControl mapRef={{ current: leafletMap }} />
            <ResetViewBtn onClick={handleGoRoot} isEn={isEn} />
            <FitViewBtn onClick={handleFitVisible} disabled={visibleDevicesForFit.length === 0} isEn={isEn} />
            <MapLegend level={level} isMobile={isMobile} />

            <ZoneStatsPanel
                zones={zoneStats} deviceRows={panelDeviceRows} level={level}
                provinceName={selectedProvince?.full_name} selectedId={selectedDistrict?.id} selectedDeviceImei={popupDevice?.imei}
                preferDevices={forceAllDevices && panelDeviceRows.length > 0 && panelDeviceRows.length <= 50}
                onClickZone={handleZoneClick} onClickDevice={(row) => focusDeviceOnMap(row.device, row.cruise)}
                onGoRoot={handleGoRoot} onGoProvince={handleBackToProvince} isMobile={isMobile} isEn={isEn}
            />

            {popupDevice && <DevicePopup device={popupDevice} cruise={popupCruise} isEn={isEn} onClose={() => { setPopupDevice(null); setPopupCruise(null); }} />}
        </div>
    );
}
