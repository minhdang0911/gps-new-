'use client';

import React, { memo, useMemo, useState } from 'react';
import { Select, Tooltip, Switch } from 'antd';
import { LoadingOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { FixedSizeList as VirtualList } from 'react-window';
import CruiseExportButton from '../../components/CruiseExportButton';
import CustomDateTimePicker from '../../components/CustomDateTimePicker';
import SearchableSelect from '../../components/SearchableSelect';
import { formatDateFromDevice } from '../../util/FormatDate';
import { distanceMeters, formatDuration } from '../../util/cruiseUtils';
import { summarizeRouteOdo } from '../util/cruiseOdo';
import { matchVehicleSearch } from '../../lib/search/canonicalVehicleSearch';

const VLIST_HEIGHT = 460;
const ROW_HEIGHT = 40;

const Row = memo(function Row({ index, style, data }) {
    const { items, activeIndex, onClick } = data;
    const p = items[index];
    const isActive = index === activeIndex;

    return (
        <div
            style={style}
            className={'iky-cruise__table-row' + (isActive ? ' iky-cruise__table-row--active' : '')}
            onClick={() => onClick(p._rawIdx ?? index)}
        >
            <div className="iky-cruise__table-cell iky-cruise__table-cell--time">
                {formatDateFromDevice(p.dateTime)}
            </div>
            <div className="iky-cruise__table-cell">{typeof p.lat === 'number' ? p.lat.toFixed(6) : ''}</div>
            <div className="iky-cruise__table-cell">{typeof p.lon === 'number' ? p.lon.toFixed(6) : ''}</div>
            <div className="iky-cruise__table-cell">{p?.velocity}</div>
        </div>
    );
});

export default function CruiseSidebar({
    t, isEn, deviceList, selectedDeviceId, setSelectedDeviceId, setSelectedImei,
    deviceOptions, loadingDevices, setDeviceSearchText, handlePresetRange,
    start, setStart, end, setEnd, handleLoadRoute, loadingRoute, error,
    rawRouteData, stats, segments, ensureAddress, activeIndex, totalKm,
    handleStart, handlePause, handleReset, isPlaying, playbackRoute,
    followMode, setFollowMode, snapToRoad, setSnapToRoad, isSnappingRoad,
    playbackRate, setPlaybackRate, sliderValue, handleSliderChange,
    commitSlider, vlistRef, handlePointClickRaw,
}) {
    const odoSummary = useMemo(() => summarizeRouteOdo(rawRouteData), [rawRouteData]);
    const odoDistanceKm = odoSummary.distanceKm;
    const odoDetail = odoSummary.validCount > 0
        ? (isEn
            ? `First (#${odoSummary.firstIndex + 1}): ${odoSummary.firstMil} km • Last (#${odoSummary.lastIndex + 1}): ${odoSummary.lastMil} km (${odoSummary.validCount}/${odoSummary.totalCount} pts)`
            : `Đầu (#${odoSummary.firstIndex + 1}): ${odoSummary.firstMil} km • Cuối (#${odoSummary.lastIndex + 1}): ${odoSummary.lastMil} km (${odoSummary.validCount}/${odoSummary.totalCount} điểm)`)
        : '';
    const odoTooltip = odoDetail
        ? `${t.result.odoDistanceTooltipPrefix || ''} ${odoDetail}`.trim()
        : (t.result.odoNoData || (isEn ? 'No odometer data' : 'Không có dữ liệu đồng hồ xe'));

    const [speedFilter, setSpeedFilter] = useState('all');

    const filteredRouteRows = useMemo(() => {
        if (!Array.isArray(rawRouteData)) return [];
        return rawRouteData
            .map((p, idx) => ({ ...p, _rawIdx: idx }))
            .filter((p) => {
                if (speedFilter === 'all') return true;
                const v = parseFloat(String(p?.velocity ?? p?.spd ?? p?.speed ?? 0)) || 0;
                if (speedFilter === 'stopped') return v <= 0;
                if (speedFilter === 'under50') return v > 0 && v <= 50;
                if (speedFilter === 'over50') return v > 50 && v <= 80;
                if (speedFilter === 'over80') return v > 80;
                return true;
            });
    }, [rawRouteData, speedFilter]);

    return (
        <aside className="iky-cruise__left">
            <div className="iky-cruise__left-card">
                <div className="iky-cruise__left-header">{t.title}</div>

                <div className="iky-cruise__form">
                    <div className="iky-cruise__form-row">
                        <label>{t.form.selectVehicle}</label>
                        <Select
                            showSearch
                            style={{ width: '100%' }}
                            placeholder={t.form.searchVehiclePlaceholder || 'Nhập biển số / IMEI / SĐT'}
                            loading={loadingDevices}
                            value={selectedDeviceId || undefined}
                            onSearch={(value) => setDeviceSearchText(value)}
                            onChange={(value) => {
                                setSelectedDeviceId(value);
                                const device = deviceList.find((d) => d._id === value);
                                setSelectedImei(device?.imei || '');
                            }}
                            filterOption={(input, option) => {
                                if (!input || !input.trim()) return true;
                                if (!option?.device) {
                                    const lowerInput = input.trim().toLowerCase();
                                    return Boolean(option?.searchable?.includes(lowerInput));
                                }
                                if (matchVehicleSearch(option.device, input, { allowFuzzy: false })) return true;
                                return matchVehicleSearch(option.device, input, { allowFuzzy: true });
                            }}
                            options={deviceOptions}
                        />
                    </div>

                    <div className="iky-cruise__form-row iky-cruise__quick-row">
                        <div className="iky-cruise__quick-group">
                            <button type="button" className="iky-cruise__quick-btn" onClick={() => handlePresetRange(1)}>
                                {t.quick.oneHour}
                            </button>
                            <button type="button" className="iky-cruise__quick-btn" onClick={() => handlePresetRange(8)}>
                                {t.quick.eightHours}
                            </button>
                            <button type="button" className="iky-cruise__quick-btn" onClick={() => handlePresetRange(24)}>
                                {t.quick.twentyFourHours}
                            </button>
                        </div>
                    </div>

                    <div className="iky-cruise__form-row">
                        <label>{t.form.from}</label>
                        <CustomDateTimePicker value={start} onChange={setStart} isEn={isEn} />
                    </div>

                    <div className="iky-cruise__form-row">
                        <label>{t.form.to}</label>
                        <CustomDateTimePicker value={end} onChange={setEnd} isEn={isEn} />
                    </div>

                    <button className="iky-cruise__load-btn" onClick={handleLoadRoute} disabled={loadingRoute}>
                        {loadingRoute ? t.form.loadingRoute : t.form.loadRoute}
                    </button>

                    <CruiseExportButton
                        isEn={isEn}
                        disabled={loadingRoute || rawRouteData.length === 0}
                        rawRouteData={rawRouteData}
                        stats={stats}
                        segments={segments}
                        device={deviceList.find((d) => d._id === selectedDeviceId)}
                        startText={start}
                        endText={end}
                        distanceMetersFn={(a, b) => distanceMeters(a, b)}
                        formatDateFn={(dt) => formatDateFromDevice(dt)}
                        formatDurationFn={(sec) => formatDuration(sec)}
                        ensureAddressFn={ensureAddress}
                    />

                    {error && <div className="iky-cruise__error">{error}</div>}
                </div>

                {rawRouteData.length > 0 && (
                    <>
                        <div className="iky-cruise__result">
                            <span>{t.result.label}</span>
                            <span>{activeIndex + 1}/{rawRouteData.length}</span>
                        </div>

                        <div className="iky-cruise__distance">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                {t.result.totalDistance}
                                <Tooltip title={t.result.totalDistanceTooltip}>
                                    <QuestionCircleOutlined style={{ fontSize: 12, opacity: 0.65, cursor: 'help' }} />
                                </Tooltip>
                            </span>
                            <span>{totalKm.toFixed(3)} {t.result.unitKm || 'km'}</span>
                        </div>

                        <div className="iky-cruise__distance">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                {t.result.odoDistance || (isEn ? 'Distance (Odometer):' : 'Quãng đường (Đồng hồ xe):')}
                                <Tooltip title={odoTooltip}>
                                    <QuestionCircleOutlined style={{ fontSize: 12, opacity: 0.65, cursor: 'help' }} />
                                </Tooltip>
                            </span>
                            <span>
                                {odoDistanceKm === null
                                    ? `-- ${t.result.unitKm || 'km'}`
                                    : `${odoDistanceKm.toFixed(3)} ${t.result.unitKm || 'km'}`}
                            </span>
                        </div>

                        <div className="iky-cruise__controls">
                            <button onClick={handleStart} disabled={isPlaying || playbackRoute.points.length < 2} aria-label="Play" title="Play">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M7.5 4.8a1.5 1.5 0 0 1 2.27-1.29l10.2 6.2a1.5 1.5 0 0 1 0 2.58l-10.2 6.2A1.5 1.5 0 0 1 7.5 17.2V4.8z" />
                                </svg>
                            </button>
                            <button onClick={handlePause} disabled={!isPlaying} aria-label="Pause" title="Pause">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <rect x="5.5" y="4.5" width="4.5" height="15" rx="2" />
                                    <rect x="14" y="4.5" width="4.5" height="15" rx="2" />
                                </svg>
                            </button>
                            <button onClick={handleReset} disabled={!playbackRoute.points.length} aria-label="Stop" title="Stop">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <rect x="5" y="5" width="14" height="14" rx="3" />
                                </svg>
                            </button>

                            <div className="iky-cruise__follow">
                                <Tooltip title={isEn ? 'Follow marker (auto pan while playing)' : 'Bám theo xe (tự pan khi chạy)'}>
                                    <span className="iky-cruise__follow-label">{isEn ? 'Follow' : 'Bám'}</span>
                                </Tooltip>
                                <Switch size="small" checked={followMode} onChange={(v) => setFollowMode(v)} />
                            </div>

                            <div className="iky-cruise__follow">
                                <Tooltip title={isEn ? 'Snap route to roads (OSRM/Mapbox matching)' : 'Bám sát mặt đường (khắc phục đường chim bay)'}>
                                    <span className="iky-cruise__follow-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                        {isEn ? 'Road' : 'Đường'}
                                        {isSnappingRoad && <LoadingOutlined spin className="iky-cruise__spin" />}
                                    </span>
                                </Tooltip>
                                <Switch size="small" checked={snapToRoad} onChange={(v) => setSnapToRoad(v)} />
                            </div>

                            <select value={playbackRate} onChange={(e) => setPlaybackRate(Number(e.target.value))} className="iky-cruise__rate">
                                <option value={0.5}>0.5x</option>
                                <option value={1}>1x</option>
                                <option value={1.5}>1.5x</option>
                                <option value={2}>2x</option>
                                <option value={3}>3x</option>
                                <option value={5}>5x</option>
                                <option value={10}>10x</option>
                            </select>

                            <input
                                type="range"
                                min={0}
                                max={Math.max(0, playbackRoute.points.length - 1)}
                                value={sliderValue}
                                onChange={handleSliderChange}
                                onMouseUp={commitSlider}
                                onTouchEnd={commitSlider}
                            />
                        </div>

                        <div style={{ marginBottom: 8 }}>
                            <SearchableSelect
                                value={speedFilter}
                                onChange={(val) => setSpeedFilter(val)}
                                searchable={false}
                                options={[
                                    { value: 'all', label: isEn ? 'All speeds' : 'Tất cả tốc độ' },
                                    { value: 'stopped', label: isEn ? 'Stopped (0 km/h)' : 'Xe dừng (0 km/h)' },
                                    { value: 'under50', label: isEn ? 'Running (≤ 50 km/h)' : 'Xe đang chạy (≤ 50 km/h)' },
                                    { value: 'over50', label: isEn ? 'Over 50 km/h (> 50–80)' : 'Xe quá 50 km/h (> 50–80)' },
                                    { value: 'over80', label: isEn ? 'Over 80 km/h (> 80)' : 'Xe quá 80 km/h (> 80)' },
                                ]}
                            />
                        </div>

                        <div className="iky-cruise__list">
                            <div className="iky-cruise__table">
                                <div className="iky-cruise__table-header">
                                    <div className="iky-cruise__table-cell iky-cruise__table-cell--time">{t.table?.time || 'Time'}</div>
                                    <div className="iky-cruise__table-cell">{t.table?.lat || 'Latitude'}</div>
                                    <div className="iky-cruise__table-cell">{t.table?.lon || 'Longitude'}</div>
                                    <div className="iky-cruise__table-cell">{t.table?.speed || 'Speed'}</div>
                                </div>

                                <VirtualList
                                    ref={vlistRef}
                                    className="iky-cruise__table-body"
                                    height={VLIST_HEIGHT}
                                    itemCount={filteredRouteRows.length}
                                    itemSize={ROW_HEIGHT}
                                    width="100%"
                                    overscanCount={12}
                                    itemData={{
                                        items: filteredRouteRows,
                                        activeIndex,
                                        onClick: handlePointClickRaw,
                                    }}
                                >
                                    {Row}
                                </VirtualList>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </aside>
    );
}
