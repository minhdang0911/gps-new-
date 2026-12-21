'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { Modal, Button, Input, message } from 'antd';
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
    const [shareModalOpen, setShareModalOpen] = useState(false);
    const [shareUrl, setShareUrl] = useState('');
    const [shareLoading, setShareLoading] = useState(false);
    const [shareMinutes, setShareMinutes] = useState(60);

    const openShareModal = () => {
        if (!devicesHook.selectedDevice?.imei) return;
        setShareUrl('');
        setShareModalOpen(true);
    };

    const handleShareVehicle = async () => {
        const dev = devicesHook.selectedDevice;
        if (!dev?.imei) return;
        setShareLoading(true);
        setShareUrl('');
        try {
            const cruise = devicesHook.lastCruiseByImei?.[dev.imei] || telemetryHook.lastCruise || {};
            const live = telemetryHook.liveTelemetry || {};
            const latVal = live.lat ?? live.latitude ?? cruise.lat ?? cruise.latitude ?? dev.lat ?? null;
            const lonVal = live.lon ?? live.lng ?? live.longitude ?? cruise.lon ?? cruise.lng ?? cruise.longitude ?? dev.lon ?? null;
            const batVal = live.battery ?? live.bat ?? telemetryHook.socByImei?.[dev.imei] ?? telemetryHook.batteryStatus?.soc ?? cruise.battery ?? null;
            const res = await fetch('/api/share-link', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    imei: dev.imei,
                    licensePlate: dev.license_plate || dev.imei,
                    driver: dev.driver_name || dev.driver || '',
                    firmware: live.firmware || cruise.firmware || telemetryHook.deviceInfo?.firmware || dev.firmware_version || '',
                    vehicleType: dev.vehicle_category_id?.name || dev.vehicle_type || '',
                    deviceType: dev.device_category_id?.name || dev.device_type || '',
                    odo: live.odo ?? cruise.odo ?? dev.odo ?? null,
                    lat: latVal,
                    lon: lonVal,
                    address: telemetryHook?.address || cruise.address || dev.address || '',
                    speed: live.speed ?? cruise.speed ?? 0,
                    battery: batVal,
                    updatedAt: cruise.updatedAt || cruise.createdAt || new Date().toISOString(),
                    ttlMinutes: shareMinutes,
                }),
            });
            const data = await res.json();
            if (data?.token) {
                setShareUrl(`${window.location.origin}/track/${data.token}`);
            } else {
                message.error(isEn ? 'Failed to create share link' : 'Không thể tạo link chia sẻ');
            }
        } catch {
            message.error(isEn ? 'Failed to create share link' : 'Không thể tạo link chia sẻ');
        } finally {
            setShareLoading(false);
        }
    };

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
                        {false && !zenMode && devicesHook.selectedDevice && (
                            <button
                                type="button"
                                onClick={openShareModal}
                                title={isEn ? 'Share vehicle location & QR' : 'Chia sẻ vị trí xe & QR'}
                                style={{
                                    position: 'absolute',
                                    top: 14,
                                    right: 112,
                                    zIndex: 900,
                                    height: 32,
                                    padding: '0 12px',
                                    borderRadius: 8,
                                    border: '1px solid #cbd5e1',
                                    background: 'rgba(255,255,255,0.94)',
                                    color: '#334155',
                                    fontSize: 12,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    boxShadow: '0 2px 8px rgba(15,23,42,0.12)',
                                }}
                            >
                                {isEn ? 'Share / QR' : 'Chia sẻ / QR'}
                            </button>
                        )}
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
            <Modal
                title={isEn ? 'Share vehicle location' : 'Chia sẻ vị trí xe'}
                open={shareModalOpen}
                onCancel={() => setShareModalOpen(false)}
                footer={null}
                width={400}
                centered
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 4 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: '#334155' }}>
                        {isEn ? 'Link expiration:' : 'Thời gian hiệu lực:'}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {[
                            { label: isEn ? '30m' : '30 phút', mins: 30 },
                            { label: isEn ? '1h' : '1 tiếng', mins: 60 },
                            { label: isEn ? '6h' : '6 tiếng', mins: 360 },
                            { label: '24h', mins: 1440 },
                        ].map((opt) => (
                            <Button
                                key={opt.mins}
                                size="small"
                                type={shareMinutes === opt.mins ? 'primary' : 'default'}
                                onClick={() => setShareMinutes(opt.mins)}
                            >
                                {opt.label}
                            </Button>
                        ))}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 12, color: '#64748b', whiteSpace: 'nowrap' }}>
                            {isEn ? 'Custom (mins):' : 'Tự nhập (phút):'}
                        </span>
                        <Input
                            type="number"
                            min={1}
                            max={10080}
                            size="small"
                            value={shareMinutes}
                            onChange={(e) => setShareMinutes(Math.max(1, Number(e.target.value) || 1))}
                            style={{ width: 90 }}
                        />
                        <Button type="primary" size="small" loading={shareLoading} onClick={handleShareVehicle} style={{ marginLeft: 'auto' }}>
                            {isEn ? 'Generate' : 'Tạo link & QR'}
                        </Button>
                    </div>

                    {shareLoading && (
                        <div style={{ textAlign: 'center', padding: '16px 0' }}>
                            <span className="iky-wave-text">{isEn ? 'Creating link...' : 'Đang tạo link...'}</span>
                        </div>
                    )}

                    {!shareLoading && shareUrl && (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, paddingTop: 6, borderTop: '1px solid #f1f5f9' }}>
                            <img
                                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(shareUrl)}`}
                                alt="QR Code"
                                width={180}
                                height={180}
                                style={{ borderRadius: 10, border: '1px solid #e2e8f0', padding: 6, background: '#fff' }}
                            />
                            <div style={{ display: 'flex', gap: 8, width: '100%' }}>
                                <Input value={shareUrl} readOnly size="small" />
                                <Button
                                    type="primary"
                                    size="small"
                                    onClick={() => {
                                        navigator.clipboard?.writeText(shareUrl);
                                        message.success(isEn ? 'Copied!' : 'Đã copy link!');
                                    }}
                                >
                                    Copy
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </Modal>
        </>
    );
};

export default MonitorPage;
