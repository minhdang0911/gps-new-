'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import MapTileSwitcher from '../components/MapTileSwitcher';
import PermissionGuard from '../components/PermissionGuard';
import './cruise.css';
import loading from '../assets/loading.gif';
import cruiseCacheManager from '../lib/cache/CruiseCacheManager';
import { useIsEn } from '../hooks/useLang';
import vi from '../locales/vi.json';
import en from '../locales/en.json';

import { useCruiseDevices } from './hooks/useCruiseDevices';
import { useCruiseRouteLoader } from './hooks/useCruiseRouteLoader';
import { useCruiseTimeline } from './hooks/useCruiseTimeline';
import { useCruiseAddress } from './hooks/useCruiseAddress';
import { useCruisePlayback } from './hooks/useCruisePlayback';
import { useCruiseLeafletMap } from './hooks/useCruiseLeafletMap';

import CruiseSidebar from './components/CruiseSidebar';
import CruiseInfoPanel from './components/CruiseInfoPanel';
import CruiseStatsModal from './components/CruiseStatsModal';

const locales = { vi, en };

export default function CruisePage() {
    const isEn = useIsEn();
    const t = isEn ? locales.en.cruise : locales.vi.cruise;

    const [activeTab, setActiveTab] = useState('route');
    const [statsOpen, setStatsOpen] = useState(false);

    const mapRef = useRef(null);
    const movingMarkerRef = useRef(null);
    const highlightDotRef = useRef(null);
    const openInfoPopupRef = useRef(null);
    const addressRefHelper = { current: null };

    const devicesHook = useCruiseDevices(t);

    const routeLoaderHook = useCruiseRouteLoader({
        selectedDeviceId: devicesHook.selectedDeviceId,
        selectedImei: devicesHook.selectedImei,
        start: devicesHook.start,
        end: devicesHook.end,
        deviceList: devicesHook.deviceList,
        isEn,
        t,
        ensureAddress: (lat, lon) => addressRefHelper.current?.(lat, lon),
    });

    const timelineHook = useCruiseTimeline(
        routeLoaderHook.rawRouteData,
        routeLoaderHook.totalKm,
    );

    const playbackHook = useCruisePlayback({
        rawRouteData: routeLoaderHook.rawRouteData,
        mapRouteData: routeLoaderHook.mapRouteData,
        mapToRawIndexRef: routeLoaderHook.mapToRawIndexRef,
        snappedPolyline: routeLoaderHook.snappedPolyline,
        snapToRoad: routeLoaderHook.snapToRoad,
        mapRef,
        movingMarkerRef,
        highlightDotRef,
        openInfoPopup: (p, anchor) => openInfoPopupRef.current?.(p, anchor),
    });

    const leafletMapHook = useCruiseLeafletMap({
        externalMapRef: mapRef,
        externalMovingMarkerRef: movingMarkerRef,
        externalHighlightDotRef: highlightDotRef,
        mapRouteData: routeLoaderHook.mapRouteData,
        playbackRoute: playbackHook.playbackRoute,
        snapToRoad: routeLoaderHook.snapToRoad,
        activeIndexRef: playbackHook.activeIndexRef,
        setActiveIndex: playbackHook.setActiveIndex,
        setSliderValue: playbackHook.setSliderValue,
        segMRef: playbackHook.segMRef,
        cumMRef: playbackHook.cumMRef,
        totalMRef: playbackHook.totalMRef,
        pendingPlayIdxRef: playbackHook.pendingPlayIdxRef,
        traveledMRef: playbackHook.traveledMRef,
        lastBearingRef: playbackHook.lastBearingRef,
        applyMovingMarkerPose: playbackHook.applyMovingMarkerPose,
        getRouteBearing: playbackHook.getRouteBearing,
        getPlayIndexForRaw: playbackHook.getPlayIndexForRaw,
        stopPlaying: playbackHook.stopPlaying,
        onPointClick: playbackHook.handlePointClickRaw,
    });

    const addressHook = useCruiseAddress({
        activeIndex: playbackHook.activeIndex,
        rawRouteData: routeLoaderHook.rawRouteData,
        isEn,
        LMap: leafletMapHook.LMap,
        mapRef,
        isPlayingRef: playbackHook.isPlayingRef,
    });

    addressRefHelper.current = addressHook.ensureAddress;
    openInfoPopupRef.current = addressHook.openInfoPopup;

    useEffect(() => {
        cruiseCacheManager.cleanupOldCache().catch((e) => console.error('Cache cleanup error:', e));
    }, []);

    const currentPoint = routeLoaderHook.rawRouteData?.[playbackHook.activeIndex] || null;

    const cruiseMapContainerRef = useRef(null);
    const [capturing, setCapturing] = useState(false);

    const handleExportSnapshot = async () => {
        if (!cruiseMapContainerRef.current || capturing) return;
        setCapturing(true);
        try {
            const html2canvas = (await import('html2canvas')).default;
            const canvas = await html2canvas(cruiseMapContainerRef.current, {
                useCORS: true,
                allowTaint: true,
                scale: 1.5,
                ignoreElements: (el) =>
                    el?.classList?.contains('leaflet-control-container') ||
                    el?.dataset?.html2canvasIgnore === 'true',
            });
            const link = document.createElement('a');
            link.download = `route-snapshot-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch {
            // ignore
        } finally {
            setCapturing(false);
        }
    };

    return (
        <PermissionGuard required={['cruise.get-history', 'cruise.get']}>
        <div className="iky-cruise">
            <CruiseSidebar
                t={t}
                isEn={isEn}
                deviceList={devicesHook.deviceList}
                selectedDeviceId={devicesHook.selectedDeviceId}
                setSelectedDeviceId={devicesHook.setSelectedDeviceId}
                setSelectedImei={devicesHook.setSelectedImei}
                deviceOptions={devicesHook.deviceOptions}
                loadingDevices={devicesHook.loadingDevices}
                setDeviceSearchText={devicesHook.setDeviceSearchText}
                handlePresetRange={devicesHook.handlePresetRange}
                start={devicesHook.start}
                setStart={devicesHook.setStart}
                end={devicesHook.end}
                setEnd={devicesHook.setEnd}
                handleLoadRoute={routeLoaderHook.handleLoadRoute}
                loadingRoute={routeLoaderHook.loadingRoute}
                error={routeLoaderHook.error}
                rawRouteData={routeLoaderHook.rawRouteData}
                stats={timelineHook.stats}
                segments={timelineHook.segments}
                ensureAddress={addressHook.ensureAddress}
                activeIndex={playbackHook.activeIndex}
                totalKm={routeLoaderHook.totalKm}
                handleStart={playbackHook.handleStart}
                handlePause={playbackHook.handlePause}
                handleReset={playbackHook.handleReset}
                isPlaying={playbackHook.isPlaying}
                playbackRoute={playbackHook.playbackRoute}
                followMode={playbackHook.followMode}
                setFollowMode={playbackHook.setFollowMode}
                snapToRoad={routeLoaderHook.snapToRoad}
                setSnapToRoad={routeLoaderHook.setSnapToRoad}
                isSnappingRoad={routeLoaderHook.isSnappingRoad}
                playbackRate={playbackHook.playbackRate}
                setPlaybackRate={playbackHook.setPlaybackRate}
                sliderValue={playbackHook.sliderValue}
                handleSliderChange={playbackHook.handleSliderChange}
                commitSlider={playbackHook.commitSlider}
                vlistRef={playbackHook.vlistRef}
                handlePointClickRaw={playbackHook.handlePointClickRaw}
            />

            <div className="iky-cruise__map" ref={cruiseMapContainerRef}>
                <button
                    type="button"
                    data-html2canvas-ignore="true"
                    onClick={handleExportSnapshot}
                    disabled={capturing}
                    title={isEn ? 'Export route snapshot (PNG)' : 'Xuất ảnh tóm tắt lộ trình (PNG)'}
                    style={{
                        position: 'absolute',
                        top: 14,
                        left: 152,
                        zIndex: 1200,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: '1px solid #e5e7eb',
                        background: 'rgba(255,255,255,0.95)',
                        color: '#1f2937',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: capturing ? 'wait' : 'pointer',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.12)',
                    }}
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <defs>
                            <linearGradient id="ikySnapGrad" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stopColor="#2563eb" />
                                <stop offset="100%" stopColor="#4f46e5" />
                            </linearGradient>
                        </defs>
                        <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" stroke="url(#ikySnapGrad)" strokeWidth="1.8" strokeLinecap="round" />
                        <rect x="6.5" y="7.5" width="11" height="9" rx="2" fill="url(#ikySnapGrad)" fillOpacity="0.14" stroke="url(#ikySnapGrad)" strokeWidth="1.6" />
                        <circle cx="12" cy="12" r="2.2" fill="url(#ikySnapGrad)" />
                        <circle cx="15.2" cy="9.8" r="0.8" fill="#4f46e5" />
                    </svg>
                    <span>{capturing ? (isEn ? 'Saving...' : 'Đang lưu...') : isEn ? 'Snapshot' : 'Xuất ảnh'}</span>
                </button>
                <MapTileSwitcher
                    mapRef={mapRef}
                    isEn={isEn}
                    style={{ top: 14, left: 56 }}
                />
                <div id="iky-cruise-map" className="iky-cruise__map-inner" />

                <CruiseInfoPanel
                    currentPoint={currentPoint}
                    currentAddr={addressHook.currentAddr}
                    currentAddrKeyRef={addressHook.currentAddrKeyRef}
                    isEn={isEn}
                />

                <CruiseStatsModal
                    statsOpen={statsOpen}
                    setStatsOpen={setStatsOpen}
                    stats={timelineHook.stats}
                    isEn={isEn}
                    activeTab={activeTab}
                    setActiveTab={setActiveTab}
                    goToRawIndex={playbackHook.handlePointClickRaw}
                />

                {routeLoaderHook.loadingRoute && (
                    <div className="iky-cruise__map-overlay">
                        <Image
                            width={600}
                            height={600}
                            src={typeof loading === 'string' ? loading : loading.src}
                            alt="Loading route"
                            className="iky-cruise__loading-gif"
                        />
                    </div>
                )}
            </div>
        </div>
        </PermissionGuard>
    );
}
