/**
 * @file useLeafletOverviewMap.js
 * @description Hook khởi tạo và quản lý vòng đời bản đồ Leaflet cho trang Overview.
 */

'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import * as turf from '@turf/turf';
import { getCachedVnGeoSync, loadVnGeoJson } from '../util/vnGeoCache';

const VIETNAM_BOUNDS = [[8.18, 102.14], [23.39, 109.46]];

const fitVietnamViewport = (map, bounds, width, animate = false) => {
    if (!map || map._removed) return;
    const isWide = width >= 900;
    map.fitBounds(bounds, {
        paddingTopLeft: isWide ? [256, 16] : [16, 16],
        paddingBottomRight: isWide ? [60, 16] : [16, 16],
        animate,
    });
};

const getChoroplethStyle = (count) => {
    if (!count || count <= 0) return { color: '#93c5fd', weight: 1, fillColor: '#eff6ff', fillOpacity: 0.45 };
    if (count < 5) return { color: '#60a5fa', weight: 1, fillColor: '#bfdbfe', fillOpacity: 0.6 };
    if (count < 30) return { color: '#3b82f6', weight: 1.1, fillColor: '#60a5fa', fillOpacity: 0.65 };
    if (count < 100) return { color: '#2563eb', weight: 1.2, fillColor: '#3b82f6', fillOpacity: 0.72 };
    if (count < 300) return { color: '#1d4ed8', weight: 1.3, fillColor: '#2563eb', fillOpacity: 0.78 };
    return { color: '#1e40af', weight: 1.4, fillColor: '#1d4ed8', fillOpacity: 0.85 };
};

const normGeoName = (s = '') =>
    String(s)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/^(tinh|thanh pho|tp\.?)\s*/i, '')
        .replace(/\s+/g, ' ')
        .trim();

export function useLeafletOverviewMap(mapContainerRef, { fullscreen = false, isProvinceRoot = true, isMerged2025 = false } = {}) {
    const [L, setL] = useState(null);
    const leafletLibRef = useRef(null);
    const leafletMapRef = useRef(null);
    const markersLayerRef = useRef(null);
    const labelsLayerRef = useRef(null);
    const geoLayerRef = useRef(null);
    const cachedGeoLayersRef = useRef({});
    const cachedLabelLayersRef = useRef({});
    const latestChoroplethRef = useRef(null);
    const maskLayerRef = useRef(null);
    const tileLayerRef = useRef(null);
    const [containerWidth, setContainerWidth] = useState(800);
    const containerWidthRef = useRef(800);
    const isProvinceRootRef = useRef(isProvinceRoot);
    isProvinceRootRef.current = isProvinceRoot;

    useEffect(() => {
        const container = mapContainerRef.current?.parentElement;
        if (!container) return;
        let prevW = container.offsetWidth;
        let prevH = container.offsetHeight;
        containerWidthRef.current = prevW || 800;
        const ro = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                containerWidthRef.current = width || 800;
                setContainerWidth(width);
                if (Math.abs(width - prevW) > 2 || Math.abs(height - prevH) > 2) {
                    prevW = width;
                    prevH = height;
                    const map = leafletMapRef.current;
                    if (map && !map._removed) {
                        map.invalidateSize({ animate: false });
                        if (isProvinceRootRef.current) {
                            const bounds = geoLayerRef.current ? geoLayerRef.current.getBounds() : VIETNAM_BOUNDS;
                            try { fitVietnamViewport(map, bounds, containerWidthRef.current, false); } catch (_) {}
                        }
                    }
                }
            }
        });
        ro.observe(container);
        setContainerWidth(container.offsetWidth);
        return () => ro.disconnect();
    }, [mapContainerRef]);

    useEffect(() => {
        let isCancelled = false;

        const initMap = async () => {
            if (leafletMapRef.current || !mapContainerRef.current) return;
            const Lf = (await import('leaflet')).default;
            await import('leaflet/dist/leaflet.css');
            if (isCancelled || !mapContainerRef.current) return;

            if (mapContainerRef.current._leaflet_id) {
                mapContainerRef.current._leaflet_id = null;
            }

            const map = Lf.map(mapContainerRef.current, {
                preferCanvas: true,
                center: [16.5, 107.5],
                zoom: 6,
                minZoom: 4,
                maxZoom: 19,
                zoomControl: false,
                attributionControl: false,
                boxZoom: false,
                wheelPxPerZoomLevel: 80,
                zoomSnap: 0.25,
                zoomDelta: 0.5,
            });

            let isRecentering = false;
            map.on('moveend zoomend', () => {
                if (isRecentering) return;
                const [[s, w], [n, e]] = VIETNAM_BOUNDS;
                const vp = map.getBounds();
                const outOfView =
                    vp.getSouth() > n ||
                    vp.getNorth() < s ||
                    vp.getWest() > e ||
                    vp.getEast() < w;

                if (outOfView) {
                    isRecentering = true;
                    map.fitBounds(VIETNAM_BOUNDS, { padding: [10, 10], animate: true });
                    setTimeout(() => { isRecentering = false; }, 600);
                }
            });

            leafletMapRef.current = map;
            maskLayerRef.current = Lf.layerGroup().addTo(map);
            markersLayerRef.current = Lf.layerGroup().addTo(map);
            labelsLayerRef.current = Lf.layerGroup().addTo(map);
            const islandGroup = Lf.layerGroup().addTo(map);
            [
                { name: 'Hoàng Sa (Đà Nẵng)', lat: 16.5, lng: 112.0 },
                { name: 'Trường Sa (Khánh Hòa)', lat: 10.0, lng: 113.8 },
            ].forEach((isl) => {
                Lf.marker([isl.lat, isl.lng], {
                    icon: Lf.divIcon({
                        className: 'vn-prov-label',
                        html: isl.name,
                        iconSize: [160, 16],
                        iconAnchor: [80, 8],
                    }),
                    interactive: false,
                    keyboard: false,
                    zIndexOffset: 500,
                }).addTo(islandGroup);
            });
            const syncLabelFontSize = () => {
                if (!map || map._removed) return;
                const z = map.getZoom();
                const size = z < 6.5 ? '8px' : z < 8 ? '10px' : '12px';
                const scale = z < 6.5 ? '0.5' : z < 8 ? '0.75' : '1';
                const container = map.getContainer();
                container?.style?.setProperty('--vn-prov-font-size', size);
                container?.style?.setProperty('--vn-cluster-scale', scale);
            };
            map.on('zoomend', syncLabelFontSize);
            syncLabelFontSize();

            setTimeout(() => {
                if (!isCancelled && map && !map._removed) {
                    map.invalidateSize({ animate: false });
                    map.dragging.enable();
                    map.scrollWheelZoom.enable();
                }
            }, 50);

            // Google Maps Tile layer (ẩn ở level toàn quốc, hiện ở level quận/thiết bị)
            const tile = Lf.tileLayer(
                'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
                {
                    maxZoom: 20,
                    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
                    opacity: 0,
                    zIndex: 1,
                }
            ).addTo(map);
            tileLayerRef.current = tile;

            // Nạp hình thể Việt Nam (vn_geo.json: 63 tỉnh thành)
            try {
                const vnGeoData = isMerged2025
                    ? (window.__vn34GeoCache ||= await fetch('/geojson/vietnam34.geojson').then((r) => r.json()))
                    : (getCachedVnGeoSync() || (await loadVnGeoJson()));

                if (!isCancelled && map && !map._removed) {
                    if (labelsLayerRef.current) labelsLayerRef.current.clearLayers();

                    geoLayerRef.current = Lf.geoJSON(vnGeoData, {
                        style: { color: '#60a5fa', weight: 1, fillColor: '#dbeafe', fillOpacity: 0.5 },
                        interactive: true,
                        onEachFeature: (feature, layer) => {
                            layer.on('mouseover', () => {
                                const base = layer._choroplethStyle;
                                layer.setStyle({
                                    weight: 2.5,
                                    color: '#1e3a8a',
                                    fillColor: base ? base.fillColor : '#93c5fd',
                                    fillOpacity: base ? Math.min(0.95, (base.fillOpacity || 0.7) + 0.15) : 0.72,
                                });
                                layer.bringToFront?.();
                            });
                            layer.on('mouseout', () => {
                                if (layer._choroplethStyle) layer.setStyle(layer._choroplethStyle);
                                else geoLayerRef.current?.resetStyle?.(layer);
                            });
                            const name = feature.properties?.oldName || feature.properties?.name || '';
                            const lower = name.toLowerCase();
                            if (lower.includes('hoàng sa') || lower.includes('trường sa')) return;
                            let labelLat, labelLng;
                            try {
                                const pt = turf.pointOnFeature(feature);
                                [labelLng, labelLat] = pt.geometry.coordinates;
                            } catch (_) {
                                const center = layer.getBounds().getCenter();
                                labelLat = center.lat;
                                labelLng = center.lng;
                            }

                            const labelMarker = Lf.marker([labelLat, labelLng], {
                                icon: Lf.divIcon({
                                    className: 'vn-prov-label',
                                    html: name,
                                    iconSize: [130, 16],
                                    iconAnchor: [65, 8],
                                }),
                                interactive: false,
                                keyboard: false,
                                zIndexOffset: -1000,
                            });
                            labelsLayerRef.current.addLayer(labelMarker);
                        },
                    }).addTo(map);
                    if (latestChoroplethRef.current) {
                        updateChoropleth(latestChoroplethRef.current.zones, latestChoroplethRef.current.active);
                    }

                    fitVietnamViewport(map, geoLayerRef.current.getBounds(), containerWidthRef.current, false);

                    const toggleLabels = () => {
                        const z = map?.getZoom() ?? 5.5;
                        if (labelsLayerRef.current) {
                            labelsLayerRef.current.eachLayer((l) => {
                                if (l._icon) l._icon.style.display = z >= 4 ? '' : 'none';
                            });
                        }
                    };
                    map.on('zoomend', toggleLabels);
                    toggleLabels();
                }
            } catch (err) {
                console.warn('[useLeafletOverviewMap] Failed to load vn_geo.json:', err);
            }

            leafletLibRef.current = Lf;
            setL(Lf);
        };

        initMap();

        return () => {
            isCancelled = true;
            if (leafletMapRef.current) {
                leafletMapRef.current.remove();
                leafletMapRef.current = null;
            }
        };
    }, [mapContainerRef]);

    const showTileLayer = useCallback(() => {
        if (tileLayerRef.current) tileLayerRef.current.setOpacity(1);
        if (leafletMapRef.current && geoLayerRef.current && leafletMapRef.current.hasLayer(geoLayerRef.current)) {
            leafletMapRef.current.removeLayer(geoLayerRef.current);
        }
        if (labelsLayerRef.current) {
            labelsLayerRef.current.eachLayer((l) => { if (l._icon) l._icon.style.display = 'none'; });
        }
    }, []);

    const focusProvince = useCallback((province) => {
        if (tileLayerRef.current) tileLayerRef.current.setOpacity(1);
        if (leafletMapRef.current && geoLayerRef.current && leafletMapRef.current.hasLayer(geoLayerRef.current)) {
            leafletMapRef.current.removeLayer(geoLayerRef.current);
        }
        if (labelsLayerRef.current) {
            labelsLayerRef.current.eachLayer((l) => { if (l._icon) l._icon.style.display = 'none'; });
        }
        if (!province) return null;
        if (maskLayerRef.current) maskLayerRef.current.clearLayers();

        const clean = (s) => (s || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[đĐ]/g, 'd')
            .replace(/^(tinh|thanh pho|tp\.?)\s+/g, '')
            .replace(/\s+/g, '');

        const target1 = clean(province.name);
        const target2 = clean(province.full_name);

        let matchedFeature = null;
        let matchedBounds = null;

        if (geoLayerRef.current) {
            geoLayerRef.current.eachLayer((layer) => {
                const props = layer.feature?.properties;
                const n1 = clean(props?.name);
                const n2 = clean(props?.oldName);
                const isMatch = (target1 && (n1 === target1 || n2 === target1)) ||
                                (target2 && (n1 === target2 || n2 === target2));

                if (isMatch && !matchedFeature) {
                    matchedFeature = layer.feature;
                    matchedBounds = layer.getBounds();
                }
            });
        }

        const Lf = leafletLibRef.current;
        if (matchedFeature && Lf && maskLayerRef.current) {
            const borderLayer = Lf.geoJSON(matchedFeature, {
                style: { color: '#2563eb', weight: 2, opacity: 0.85, fill: false },
                interactive: false,
            });
            maskLayerRef.current.addLayer(borderLayer);
        }

        return matchedBounds;
    }, []);

    const hideTileLayer = useCallback(() => {
        if (tileLayerRef.current) tileLayerRef.current.setOpacity(0);
        if (maskLayerRef.current) maskLayerRef.current.clearLayers();
        if (leafletMapRef.current && geoLayerRef.current && !leafletMapRef.current.hasLayer(geoLayerRef.current)) {
            leafletMapRef.current.addLayer(geoLayerRef.current);
        }
        if (labelsLayerRef.current) {
            labelsLayerRef.current.eachLayer((l) => { if (l._icon) l._icon.style.display = ''; });
        }
    }, []);

    // Cập nhật ranh giới 63 / 34 tỉnh mượt mà khi toggle mà không khởi tạo lại map
    useEffect(() => {
        const map = leafletMapRef.current;
        const Lf = leafletLibRef.current;
        if (!map || map._removed || !Lf) return;

        let cancelled = false;
        (async () => {
            try {
                const vnGeoData = isMerged2025
                    ? (window.__vn34GeoCache ||= await fetch('/geojson/vietnam34.geojson').then((r) => r.json()))
                    : (getCachedVnGeoSync() || (await loadVnGeoJson()));
                if (cancelled || !leafletMapRef.current || leafletMapRef.current._removed) return;

                if (geoLayerRef.current) {
                    map.removeLayer(geoLayerRef.current);
                    geoLayerRef.current = null;
                }
                if (labelsLayerRef.current) {
                    labelsLayerRef.current.clearLayers();
                }

                const modeKey = isMerged2025 ? '34' : '63';
                if (cachedGeoLayersRef.current[modeKey]) {
                    geoLayerRef.current = cachedGeoLayersRef.current[modeKey];
                    geoLayerRef.current.addTo(map);
                    if (cachedLabelLayersRef.current[modeKey] && labelsLayerRef.current) {
                        cachedLabelLayersRef.current[modeKey].forEach((m) => labelsLayerRef.current.addLayer(m));
                    }
                    geoDataRef.current = vnGeoData;
                    if (latestChoroplethRef.current) {
                        updateChoropleth(latestChoroplethRef.current.zones, latestChoroplethRef.current.active);
                    }
                    return;
                }
                const builtLabels = [];

                geoLayerRef.current = Lf.geoJSON(vnGeoData, {
                    style: { color: '#3b82f6', weight: 1, fillColor: '#dbeafe', fillOpacity: 0.45 },
                    interactive: true,
                    onEachFeature: (feature, layer) => {
                        layer.on('mouseover', () => {
                            const base = layer._choroplethStyle;
                            layer.setStyle({
                                weight: 2.5,
                                color: '#1e3a8a',
                                fillColor: base ? base.fillColor : '#93c5fd',
                                fillOpacity: base ? Math.min(0.95, (base.fillOpacity || 0.7) + 0.15) : 0.72,
                            });
                            layer.bringToFront?.();
                        });
                        layer.on('mouseout', () => {
                            geoLayerRef.current?.resetStyle?.(layer);
                        });
                        const name =
                            feature.properties?.ten_tinh ||
                            feature.properties?.oldName ||
                            feature.properties?.name ||
                            feature.properties?.Name ||
                            feature.properties?.NAME_1 ||
                            '';
                        if (!name) return;
                        const lower = name.toLowerCase();
                        if (lower.includes('hoàng sa') || lower.includes('trường sa')) return;
                        let labelLat, labelLng;
                        const LABEL_OVERRIDES = isMerged2025
                            ? {
                                  'TP. Hồ Chí Minh': [10.82, 106.72],
                                  'Tây Ninh': [10.80, 106.15],
                              }
                            : {};
                        if (LABEL_OVERRIDES[name]) {
                            [labelLat, labelLng] = LABEL_OVERRIDES[name];
                        } else {
                            try {
                                let targetFeature = feature;
                                if (feature?.geometry?.type === 'MultiPolygon' && Array.isArray(feature.geometry.coordinates)) {
                                    let bestPoly = feature.geometry.coordinates[0];
                                    let bestArea = -1;
                                    for (const coords of feature.geometry.coordinates) {
                                        const poly = turf.polygon(coords);
                                        const area = turf.area(poly);
                                        if (area > bestArea) {
                                            bestArea = area;
                                            bestPoly = coords;
                                        }
                                    }
                                    targetFeature = turf.polygon(bestPoly);
                                }
                                const pt = turf.centerOfMass(targetFeature);
                                [labelLng, labelLat] = pt.geometry.coordinates;
                            } catch (_) {
                                const center = layer.getBounds().getCenter();
                                labelLat = center.lat;
                                labelLng = center.lng;
                            }
                        }
                        const labelMarker = Lf.marker([labelLat, labelLng], {
                            icon: Lf.divIcon({
                                className: 'vn-prov-label',
                                html: name,
                                iconSize: [130, 16],
                                iconAnchor: [65, 8],
                            }),
                            interactive: false,
                            keyboard: false,
                            zIndexOffset: -1000,
                        });
                        labelsLayerRef.current?.addLayer(labelMarker);
                        builtLabels.push(labelMarker);
                    },
                }).addTo(map);
                cachedGeoLayersRef.current[modeKey] = geoLayerRef.current;
                cachedLabelLayersRef.current[modeKey] = builtLabels;
                geoDataRef.current = vnGeoData;
                if (latestChoroplethRef.current) {
                    updateChoropleth(latestChoroplethRef.current.zones, latestChoroplethRef.current.active);
                }
            } catch {
                // ignore
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [isMerged2025]);

    const fitToVietnam = useCallback((animate = true) => {
        if (leafletMapRef.current && !leafletMapRef.current._removed) {
            const bounds = geoLayerRef.current ? geoLayerRef.current.getBounds() : VIETNAM_BOUNDS;
            try {
                fitVietnamViewport(leafletMapRef.current, bounds, containerWidthRef.current, animate);
            } catch (_) {}
        }
    }, []);

    useEffect(() => {
        const resyncViewport = () => {
            const map = leafletMapRef.current;
            if (!map || map._removed) return;
            const parent = mapContainerRef.current?.parentElement;
            if (parent) containerWidthRef.current = parent.offsetWidth || containerWidthRef.current;
            map.invalidateSize({ animate: false });
            if (isProvinceRootRef.current) fitToVietnam(false);
        };
        const t1 = setTimeout(resyncViewport, 60);
        const t2 = setTimeout(resyncViewport, 220);
        return () => { clearTimeout(t1); clearTimeout(t2); };
    }, [fullscreen, mapContainerRef, fitToVietnam]);

    const updateChoropleth = useCallback((zones = [], active = true) => {
        latestChoroplethRef.current = { zones, active };
        const geoLayer = geoLayerRef.current;
        if (!geoLayer) return;
        const countMap = {};
        let totalAll = 0;
        (zones || []).forEach((z) => {
            const c = z.total || 0;
            totalAll += c;
            countMap[normGeoName(z.name)] = { count: c, online: z.online || 0, offline: z.offline || 0, name: z.name };
        });
        geoLayer.eachLayer((layer) => {
            const props = layer.feature?.properties || {};
            const rawName = props.oldName || props.name || props.ten_tinh || props.NAME_1 || '';
            const info = active ? countMap[normGeoName(rawName)] : null;
            const style = getChoroplethStyle(info?.count || 0);
            layer._choroplethStyle = style;
            layer.setStyle(style);
            if (active && info && info.count > 0 && totalAll > 0) {
                const pct = ((info.count / totalAll) * 100).toFixed(1);
                layer.bindTooltip(
                    `<div style="font-size:11.5px;line-height:1.4"><b>${info.name}</b><br/>${info.count} thiết bị (${pct}%) · <span style="color:#16a34a">${info.online} online</span></div>`,
                    { sticky: true, direction: 'top', opacity: 0.95 }
                );
            } else {
                layer.unbindTooltip?.();
            }
        });
    }, []);

    return {
        L,
        leafletMap: leafletMapRef.current,
        markersLayer: markersLayerRef.current,
        labelsLayer: labelsLayerRef.current,
        geoLayerRef,
        containerWidth,
        isMobile: containerWidth < 480,
        showTileLayer,
        hideTileLayer,
        fitToVietnam,
        focusProvince,
        updateChoropleth,
    };
}
