'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useOverviewData } from './hooks/useOverviewData';
import OverviewStatsRow from './components/OverviewStatsRow';
import OverviewMapCardHeader from './components/OverviewMapCardHeader';
import OverviewHeaderActions from './components/OverviewHeaderActions';
import ActiveFilterChips from './components/ActiveFilterChips';
import DeviceTable from './components/DeviceTable';
import ExpirationStatsModal from './components/ExpirationStatsModal';
import VietnamMapDrillDown from './VietnamMapDrillDown';
import PermissionGuard from '../components/PermissionGuard';
import PageTourButton from '../components/PageTourButton';
import { FleetTotalIcon } from './OverviewIcons';
import './map.css';
import './overview.css';

export default function OverviewPage() {
    const [isMerged2025, setIsMerged2025] = useState(false);
    const data = useOverviewData({ isMerged2025 });
    const {
        devices, cruiseByImei, provinces, loading, refreshing, lastUpdated,
        mapFilter, toggleFilter, expDateFilter, expStatusFilter, applyExpMapFilter,
        distributorFilter, setDistributorFilter,
        regionFilter, setRegionFilter, highlightDevice, setHighlightDevice,
        viewMode, setViewMode, isAdmin, isEn, onlineMap, distributorOptions,
        distributorStats, regionFilteredDevices, displayDevices,
        displayTotal, displayOnline, displayOffline, systemOnlineCount, expSummary,
        totalDevices, fetchAll, handleExport, setDrillDevices, drillDevices,
    } = data;
    const [yesterdayKpi, setYesterdayKpi] = React.useState(null);

    React.useEffect(() => {
        if (loading || !totalDevices) return;
        let cancelled = false;
        const userId = typeof window !== 'undefined' ? localStorage.getItem('userid') : null;
        const userRole = typeof window !== 'undefined' ? (localStorage.getItem('role') || '') : '';
        const kpiScope = userRole === 'administrator' ? 'global' : `${userRole || 'user'}_${userId || 'unknown'}`;
        fetch('/api/kpi-snapshot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                scope: kpiScope,
                total: totalDevices,
                online: systemOnlineCount,
                offline: Math.max(0, totalDevices - systemOnlineCount),
                expired: expSummary?.expiredCount || 0,
                soon: expSummary?.soonCount || 0,
            }),
        })
            .then((r) => r.json())
            .then((res) => {
                if (!cancelled && res?.yesterday) setYesterdayKpi(res.yesterday);
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [loading, totalDevices, systemOnlineCount, expSummary?.expiredCount, expSummary?.soonCount]);

    const t = (vi, en) => (isEn ? en : vi);
    const mapCardRef = useRef(null);
    const [fullscreen, setFullscreen] = useState(false);
    const [expModalOpen, setExpModalOpen] = useState(false);
    const [regionResetKey, setRegionResetKey] = useState(0);
    const trackedExpCount = devices.filter((d) => Boolean(d?.date_exp)).length;
    const [mapHeight, setMapHeight] = useState(580);

    useEffect(() => {
        const handleFsChange = () => setFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    const toggleFullscreen = useCallback(() => {
        if (!document.fullscreenElement) {
            mapCardRef.current?.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }, []);

    const updateHeight = useCallback(() => {
        if (typeof window === 'undefined') return;
        const w = window.innerWidth;
        if (w < 480) setMapHeight(380);
        else if (w < 768) setMapHeight(460);
        else if (w < 1280) setMapHeight(540);
        else setMapHeight(600);
    }, []);

    useEffect(() => {
        const raf = requestAnimationFrame(updateHeight);
        window.addEventListener('resize', updateHeight);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', updateHeight);
        };
    }, [updateHeight]);

    const formatLastUpdated = () => {
        if (!lastUpdated) return '';
        return lastUpdated.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <PermissionGuard required={['cruise.get-list', 'cruise.get']}>
        <div className="ov-page">
            <div className="ov-header">
                <div className="ov-title-row">
                    <div className="ov-title-icon">
                        <FleetTotalIcon size={20} color="#ffffff" />
                    </div>
                    <div>
                        <div className="ov-title">{t('Tổng quan hệ thống', 'System Overview')}</div>
                        {lastUpdated && (
                            <div className="ov-subtitle">
                                {t('Cập nhật lúc', 'Updated at')} {formatLastUpdated()}
                            </div>
                        )}
                        {!loading && totalDevices > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 6, flexWrap: 'wrap' }}>
                                <div style={{ flex: 1, height: 4, borderRadius: 2, background: '#e2e8f0', overflow: 'hidden', minWidth: 90, maxWidth: 140 }}>
                                    <div style={{
                                        height: '100%', borderRadius: 2, background: '#16a34a',
                                        width: `${Math.round((systemOnlineCount / Math.max(totalDevices, 1)) * 100)}%`,
                                        transition: 'width .4s ease',
                                    }} />
                                </div>
                                <span style={{ fontSize: 10.5, color: '#16a34a', fontWeight: 700 }}>
                                    {Math.round((systemOnlineCount / Math.max(totalDevices, 1)) * 100)}% online ({systemOnlineCount}/{totalDevices})
                                </span>
                                {displayTotal !== totalDevices && (
                                    <span style={{ fontSize: 10.5, color: '#1d4ed8', fontWeight: 600 }}>
                                        · {t(`Đang lọc: ${displayOnline}/${displayTotal} online`, `Filtered: ${displayOnline}/${displayTotal} online`)}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <OverviewHeaderActions
                    isMerged2025={isMerged2025}
                    setIsMerged2025={setIsMerged2025}
                    isAdmin={isAdmin}
                    distributorOptions={distributorOptions}
                    distributorFilter={distributorFilter}
                    setDistributorFilter={setDistributorFilter}
                    provinces={provinces}
                    devices={devices}
                    cruiseByImei={cruiseByImei}
                    setRegionFilter={setRegionFilter}
                    regionResetKey={regionResetKey}
                    loading={loading}
                    refreshing={refreshing}
                    trackedExpCount={trackedExpCount}
                    expSummary={expSummary}
                yesterdayKpi={yesterdayKpi}
                    regionFilter={regionFilter}
                    regionFilteredDevices={regionFilteredDevices}
                    onOpenExpStats={() => setExpModalOpen(true)}
                    onExport={handleExport}
                    onRefresh={() => fetchAll(true, true)}
                    isEn={isEn}
                />
            </div>

            <OverviewStatsRow
                displayTotal={displayTotal}
                totalDevices={totalDevices}
                displayOnline={displayOnline}
                displayOffline={displayOffline}
                expSummary={expSummary}
                yesterdayKpi={yesterdayKpi}
                expDateFilter={expDateFilter}
                expStatusFilter={expStatusFilter}
                onOpenExpStats={() => setExpModalOpen(true)}
                distributorStats={distributorStats}
                distributorFilter={distributorFilter}
                mapFilter={mapFilter}
                setMapFilter={toggleFilter}
                loading={loading}
                isAdmin={isAdmin}
                isEn={isEn}
            />

            <ExpirationStatsModal
                open={expModalOpen}
                onClose={() => setExpModalOpen(false)}
                devices={devices}
                onFilterMap={({ dateKey, status }) => {
                    applyExpMapFilter({ dateKey, status });
                    setExpModalOpen(false);
                }}
                onExport={handleExport}
                isEn={isEn}
            />

            <ActiveFilterChips
                regionFilter={regionFilter}
                provinces={provinces}
                onClearRegion={() => {
                    setRegionFilter(null);
                    setRegionResetKey((k) => k + 1);
                }}
                mapFilter={mapFilter}
                expDateFilter={expDateFilter}
                expStatusFilter={expStatusFilter}
                onClearMapFilter={() => toggleFilter('all')}
                distributorFilter={distributorFilter}
                distributorOptions={distributorOptions}
                onClearDistributor={() => setDistributorFilter(null)}
                displayTotal={displayTotal}
                totalDevices={totalDevices}
                isEn={isEn}
            />

            <div className="ov-map-card" ref={mapCardRef}>
                <OverviewMapCardHeader
                    viewMode={viewMode}
                    setViewMode={setViewMode}
                    devices={devices}
                    cruiseByImei={cruiseByImei}
                    filteredDevices={displayDevices}
                    highlightDevice={highlightDevice}
                    setHighlightDevice={setHighlightDevice}
                    fullscreen={fullscreen}
                    toggleFullscreen={toggleFullscreen}
                    drillDevices={drillDevices}
                    displayTotal={displayTotal}
                    loading={loading}
                    isEn={isEn}
                    isMerged2025={isMerged2025}
                    setIsMerged2025={setIsMerged2025}
                />

                <div className="ov-map-body" style={{ height: fullscreen ? '100%' : (viewMode === 'table' ? 620 : mapHeight) }}>
                    {viewMode === 'map' ? (
                        <VietnamMapDrillDown
                            isMerged2025={isMerged2025}
                            devices={displayDevices}
                            cruiseByImei={cruiseByImei}
                            height={fullscreen ? '100%' : mapHeight}
                            fullscreen={fullscreen}
                            forceAllDevices={
                                (Boolean(regionFilter?.checkedProvs?.size) && displayDevices.length <= 500)
                                || (displayDevices.length > 0 && displayDevices.length <= 50)
                                || ((mapFilter === 'online' || mapFilter === 'offline' || mapFilter === 'exp' || mapFilter === 'expired' || mapFilter === 'soon') && displayDevices.length <= 500)
                            }
                            highlightDevice={highlightDevice}
                            onDrillChange={setDrillDevices}
                            isEn={isEn}
                        />
                    ) : (
                        <DeviceTable
                            devices={displayDevices}
                            cruiseByImei={cruiseByImei}
                            isEn={isEn}
                            onlineMap={onlineMap}
                            onLocateOnMap={(device) => {
                                setHighlightDevice(device ? { ...device, _ts: Date.now() } : null);
                                setViewMode('map');
                            }}
                        />
                    )}
                </div>
            </div>
        </div>
        <PageTourButton />
        </PermissionGuard>
    );
}
