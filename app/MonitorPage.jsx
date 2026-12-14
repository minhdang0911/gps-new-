'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import MapTileSwitcher from './components/MapTileSwitcher';
import './MonitorPage.css';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useIsEn } from './hooks/useLang';
import { useAuthStore } from './stores/authStore';
import { toLocalDateTimeInput } from './util/time';
import { isMqttAlive } from './monitor/util/monitorHelpers';
import { getDeviceExpirationInfo, buildCruiseHistoryFilter } from './monitor/util/monitorExpiration';
import { useMonitorDevices } from './monitor/hooks/useMonitorDevices';
import { useMonitorLeafletMap } from './monitor/hooks/useMonitorLeafletMap';
import { useMonitorTelemetry } from './monitor/hooks/useMonitorTelemetry';
import { useMonitorControl } from './monitor/hooks/useMonitorControl';
import MonitorSidebar from './monitor/components/MonitorSidebar';
import MonitorPopup from './monitor/components/MonitorPopup';
import MonitorExpiredOverlay from './monitor/components/MonitorExpiredOverlay';

import vi from './locales/vi.json';
import en from './locales/en.json';

const locales = { vi, en };

const MqttConnector = dynamic(() => import('./components/MqttConnector'), {
    ssr: false,
    loading: () => null,
});

const MonitorPage = () => {
    const router = useRouter();
    const isEn = useIsEn();
    const [zenMode, setZenMode] = useState(false);

    useEffect(() => {
        if (!zenMode) return;
        const onKey = (e) => {
            if (e.key === 'Escape') setZenMode(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [zenMode]);

    useEffect(() => {
        const timer = setTimeout(() => {
            mapHook?.mapRef?.current?.invalidateSize?.();
        }, 80);
        return () => clearTimeout(timer);
    }, [zenMode]);

    const t = isEn ? locales.en.monitor : locales.vi.monitor;

    const token = useMemo(() => {
        if (typeof window === 'undefined') return '';
        return localStorage.getItem('accessToken') || '';
    }, []);

    const user = useAuthStore((s) => s.user);
    const [localRole, setLocalRole] = useState('');

    useEffect(() => {
        if (typeof window === 'undefined') return;
        setLocalRole(localStorage.getItem('role') || '');
    }, []);

    const role = user?.position || user?.role || localRole;
    const lastMqttAtRef = useRef(0);

    const [leftTab, setLeftTab] = useState('monitor');
    const [detailTab, setDetailTab] = useState('status');

    const [historyDeviceId, setHistoryDeviceId] = useState('');
    const [historyStart, setHistoryStart] = useState('');
    const [historyEnd, setHistoryEnd] = useState('');
    const [historyMessage, setHistoryMessage] = useState('');
    const [historyMessageType, setHistoryMessageType] = useState('');

    const openPopupRef = useRef(null);
    const resetTelemetryRef = useRef(null);

    const devicesHook = useMonitorDevices({
        token,
        onOpenPopup: () => openPopupRef.current?.(),
        onDeviceSelectReset: (device) => {
            resetTelemetryRef.current?.(device);
        },
    });

    const mapHook = useMonitorLeafletMap({ lat: 10.7542506, lng: 106.6170202 });
    openPopupRef.current = () => mapHook.setShowPopup(true);

    useEffect(() => {
        if (devicesHook.selectedDevice) {
            mapHook.setShowPopup(true);
        }
    }, [devicesHook.selectedDevice, mapHook.setShowPopup]);

    const telemetryHook = useMonitorTelemetry({
        token,
        selectedDevice: devicesHook.selectedDevice,
        LMap: mapHook.LMap,
        mapRef: mapHook.mapRef,
        markerRef: mapHook.markerRef,
        updatePopupPosition: mapHook.updatePopupPosition,
        makeIconRef: mapHook.makeIconRef,
        isMobileNowRef: mapHook.isMobileNowRef,
        currentMarkerAssetRef: mapHook.currentMarkerAssetRef,
        currentHeadingRef: mapHook.currentHeadingRef,
        isEn,
        t,
        lastMqttAtRef,
    });

    resetTelemetryRef.current = (device) => {
        telemetryHook.resetTelemetry(device);
        mapHook.setShowPopup(true);
    };

    const controlHook = useMonitorControl({
        selectedDevice: devicesHook.selectedDevice,
        liveTelemetry: telemetryHook.liveTelemetry,
        lastCruise: telemetryHook.lastCruise,
        batteryStatus: telemetryHook.batteryStatus,
        lastMqttAtRef,
        t,
    });

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (!devicesHook.deviceList.length) return;

        if (!historyDeviceId && devicesHook.deviceList[0]) {
            setHistoryDeviceId(devicesHook.deviceList[0]._id);
        }

        if (!historyStart || !historyEnd) {
            const now = new Date();
            const start = new Date(now);
            start.setHours(0, 0, 0, 0);
            const end = new Date(now);
            end.setHours(23, 59, 0, 0);
            setHistoryStart(toLocalDateTimeInput(start));
            setHistoryEnd(toLocalDateTimeInput(end));
        }
    }, [devicesHook.deviceList, historyDeviceId, historyStart, historyEnd]);

    const handleSaveHistoryFilter = () => {
        const imei = devicesHook.deviceList.find((d) => d._id === historyDeviceId)?.imei || '';
        const { error, filter } = buildCruiseHistoryFilter({
            deviceId: historyDeviceId,
            imei,
            start: historyStart,
            end: historyEnd,
            errorMessages: t.history,
        });
        if (error) {
            setHistoryMessage(error);
            setHistoryMessageType('error');
            return;
        }
        try {
            localStorage.setItem('iky_cruise_filter', JSON.stringify(filter));
            router.push('/cruise');
            setHistoryMessage(t.history.saveSuccess);
            setHistoryMessageType('success');
        } catch {
            setHistoryMessage(t.history.saveFailed);
            setHistoryMessageType('error');
        }
    };

    const sosVal = isMqttAlive(lastMqttAtRef) ? telemetryHook.liveTelemetry?.sos : telemetryHook.lastCruise?.sos;
    const isLocked = sosVal === 1 || sosVal === '1';
    const deviceStatusText = isLocked ? t.control.statusActivated : t.control.statusNotActivated;
    const deviceStatusClass = isLocked ? 'iky-monitor__tag-red' : 'iky-monitor__tag-green';

    const loadingBattery = telemetryHook.batteryQuery.isFetching;
    const loadingDeviceInfo = telemetryHook.deviceInfoQuery.isFetching;
    const loadingCruise = telemetryHook.lastCruiseQuery.isFetching;
    const isRefreshing = loadingDeviceInfo || loadingCruise || loadingBattery || telemetryHook.loadingAddress;
    const isStatusLoading = !devicesHook.selectedDevice || loadingDeviceInfo || loadingCruise;
    const isBatteryLoading = !devicesHook.selectedDevice || loadingBattery;
    const selectedExp = getDeviceExpirationInfo(devicesHook.selectedDevice, devicesHook.expByImei);

    useEffect(() => {
        if (!selectedExp.isExpired) {
            requestAnimationFrame(() => {
                mapHook.mapRef?.current?.invalidateSize?.();
                mapHook.updatePopupPosition?.(true);
            });
        }
    }, [selectedExp.isExpired, mapHook.mapRef, mapHook.updatePopupPosition]);

    return (
        <>
            <MqttConnector
                imei={selectedExp.isExpired ? undefined : devicesHook.selectedDevice?.imei}
                onMessage={telemetryHook.handleMqttMessage}
                onClientReady={(client) => { controlHook.mqttClientRef.current = client; }}
            />

            <div className="iky-monitor">
                <MonitorSidebar
                    t={t} isEn={isEn} leftTab={leftTab} setLeftTab={setLeftTab}
                    searchText={devicesHook.searchText} setSearchText={devicesHook.setSearchText}
                    statusFilter={devicesHook.statusFilter} setStatusFilter={devicesHook.setStatusFilter}
                    expFilter={devicesHook.expFilter} setExpFilter={devicesHook.setExpFilter}
                    filteredDevices={devicesHook.filteredDevices}
                    lastCruiseByImei={devicesHook.lastCruiseByImei}
                    onlineCount={devicesHook.onlineCount}
                    offlineCount={devicesHook.offlineCount}
                    loadingDevices={devicesHook.loadingDevices}
                    selectedDevice={devicesHook.selectedDevice} socByImei={telemetryHook.socByImei} expByImei={devicesHook.expByImei}
                    handleSelectDevice={(d) => { devicesHook.handleSelectDevice(d); mapHook.setShowPopup(true); }}
                    listContainerRef={devicesHook.listContainerRef}
                    historyDeviceId={historyDeviceId} setHistoryDeviceId={setHistoryDeviceId}
                    historyStart={historyStart} setHistoryStart={setHistoryStart}
                    historyEnd={historyEnd} setHistoryEnd={setHistoryEnd}
                    handleSaveHistoryFilter={handleSaveHistoryFilter}
                    historyMessage={historyMessage} historyMessageType={historyMessageType}
                    deviceList={devicesHook.deviceList}
                />

                <section className="iky-monitor__center">
                    <div
                        className="iky-monitor__map"
                        style={
                            zenMode
                                ? {
                                      position: 'fixed',
                                      inset: 0,
                                      zIndex: 9999,
                                      width: '100vw',
                                      height: '100vh',
                                      borderRadius: 0,
                                  }
                                : undefined
                        }
                    >
                        <button
                            type="button"
                            onClick={() => setZenMode((v) => !v)}
                            title={
                                zenMode
                                    ? isEn ? 'Exit fullscreen (Esc)' : 'Thoát treo màn hình (Esc)'
                                    : isEn ? 'Wallboard mode' : 'Chế độ treo màn hình'
                            }
                            style={{
                                position: 'absolute',
                                top: 14,
                                right: 16,
                                zIndex: 900,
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
                                cursor: 'pointer',
                                boxShadow: '0 4px 12px rgba(15,23,42,0.12)',
                            }}
                        >
                            {zenMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                            <span>{zenMode ? (isEn ? 'Exit' : 'Thoát') : isEn ? 'Wallboard' : 'Treo màn'}</span>
                        </button>
                        <MapTileSwitcher
                            mapRef={mapHook.mapRef}
                            isEn={isEn}
                            style={{ bottom: 24, right: 16 }}
                        />
                        <div
                            id="iky-map"
                            className="iky-monitor__map-inner"
                            style={selectedExp.isExpired ? { visibility: 'hidden', pointerEvents: 'none' } : undefined}
                        />
                        {selectedExp.isExpired ? (
                            <MonitorExpiredOverlay
                                device={devicesHook.selectedDevice}
                                expDateLabel={selectedExp.expDateLabel}
                                daysLeft={selectedExp.daysLeft}
                                isEn={isEn}
                            />
                        ) : (
                            mapHook.showPopup && (
                                <MonitorPopup
                                    popupWrapperRef={mapHook.popupWrapperRef}
                                    detailTab={detailTab} setDetailTab={setDetailTab}
                                    role={role} t={t} isRefreshing={isRefreshing}
                                    isStatusLoading={isStatusLoading} selectedDevice={devicesHook.selectedDevice}
                                    expByImei={devicesHook.expByImei}
                                    deviceInfo={telemetryHook.deviceInfo} liveTelemetry={telemetryHook.liveTelemetry}
                                    lastCruise={telemetryHook.lastCruise} batteryStatus={telemetryHook.batteryStatus}
                                    lastMqttAtRef={lastMqttAtRef} isEn={isEn} address={telemetryHook.address}
                                    deprecatedAddress={telemetryHook.deprecatedAddress}
                                    loadingAddress={telemetryHook.loadingAddress}
                                    addressError={telemetryHook.addressError} cruiseError={telemetryHook.cruiseError}
                                    isConnected={controlHook.isConnected} deviceStatusClass={deviceStatusClass}
                                    isLocked={isLocked} deviceStatusText={deviceStatusText}
                                    handleConfirmLock={controlHook.handleConfirmLock}
                                    handleConfirmUnlock={controlHook.handleConfirmUnlock}
                                    lockLoading={controlHook.lockLoading} pendingAction={controlHook.pendingAction}
                                    lockError={controlHook.lockError} isBatteryLoading={isBatteryLoading}
                                />
                            )
                        )}
                    </div>
                </section>
            </div>
        </>
    );
};

export default MonitorPage;
