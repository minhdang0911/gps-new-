'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import DeviceListItem from './DeviceListItem';
import { getDriverName } from '../util/monitorHelpers';
import SearchableSelect from '../../components/SearchableSelect';
import CustomDateTimePicker from '../../components/CustomDateTimePicker';

export default function MonitorSidebar({
    t,
    isEn,
    leftTab,
    setLeftTab,
    searchText,
    setSearchText,
    statusFilter,
    setStatusFilter,
    expFilter = 'all',
    setExpFilter,
    filteredDevices,
    loadingDevices,
    selectedDevice,
    socByImei,
    expByImei = {},
    handleSelectDevice,
    listContainerRef,
    historyDeviceId,
    setHistoryDeviceId,
    historyStart,
    setHistoryStart,
    historyEnd,
    setHistoryEnd,
    handleSaveHistoryFilter,
    historyMessage,
    historyMessageType,
    deviceList,
    lastCruiseByImei,
    onlineCount: onlineCountProp,
    offlineCount: offlineCountProp,
}) {
    const [collapsed, setCollapsed] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            window.dispatchEvent(new Event('resize'));
        }, 60);
        return () => clearTimeout(timer);
    }, [collapsed]);

    const { onlineCount, offlineCount } = useMemo(() => {
        if (typeof onlineCountProp === 'number' && typeof offlineCountProp === 'number') {
            return { onlineCount: onlineCountProp, offlineCount: offlineCountProp };
        }
        let online = 0;
        let offline = 0;
        (deviceList || []).forEach((d) => {
            if (d?.status === 10) online += 1;
            else offline += 1;
        });
        return { onlineCount: online, offlineCount: offline };
    }, [deviceList, onlineCountProp, offlineCountProp]);

    const displayDevices = filteredDevices || [];

    if (collapsed) {
        return (
            <aside className="iky-monitor__left iky-monitor__left--collapsed">
                <button
                    type="button"
                    className="iky-monitor__collapse-btn"
                    onClick={() => setCollapsed(false)}
                    title={isEn ? 'Expand sidebar' : 'Mở rộng thanh bên'}
                    aria-label="Expand sidebar"
                >
                    <ChevronRight size={16} />
                </button>
            </aside>
        );
    }

    return (
        <aside className="iky-monitor__left">
            <div
                className={
                    'iky-monitor__left-card' + (leftTab === 'monitor' ? ' iky-monitor__left-card--full' : '')
                }
            >
                <div className="iky-monitor__left-tabs" style={{ position: 'relative' }}>
                    <button
                        className={
                            'iky-monitor__left-tab' +
                            (leftTab === 'monitor' ? ' iky-monitor__left-tab--active' : '')
                        }
                        onClick={() => setLeftTab('monitor')}
                    >
                        {t.tabs.monitor}
                    </button>
                    <button
                        className={
                            'iky-monitor__left-tab' +
                            (leftTab === 'history' ? ' iky-monitor__left-tab--active' : '')
                        }
                        onClick={() => setLeftTab('history')}
                    >
                        {t.tabs.history}
                    </button>
                    <button
                        type="button"
                        className="iky-monitor__collapse-btn iky-monitor__collapse-btn--inline"
                        onClick={() => setCollapsed(true)}
                        title={isEn ? 'Collapse sidebar' : 'Thu gọn thanh bên'}
                        aria-label="Collapse sidebar"
                    >
                        <ChevronLeft size={15} />
                    </button>
                </div>

                {leftTab === 'monitor' && (
                    <div className="iky-monitor__left-body">
                        <div className="iky-monitor__left-section">
                            <div className="iky-monitor__left-label">{t.filter.searchLabel}</div>
                            <input
                                className="iky-monitor__input"
                                placeholder={t.filter.searchPlaceholder}
                                value={searchText}
                                onChange={(e) => setSearchText(e.target.value)}
                            />
                        </div>

                        <div className="iky-monitor__left-section">
                            <div className="iky-monitor__left-label">{t.filter.statusLabel}</div>
                            <SearchableSelect
                                value={statusFilter}
                                onChange={(val) => setStatusFilter(val)}
                                searchPlaceholder={isEn ? 'Search status...' : 'Tìm trạng thái...'}
                                emptyText={isEn ? 'No results' : 'Không có kết quả'}
                                options={[
                                    { value: 'all', label: t.filter.statusAll },
                                    { value: 'online', label: t.filter.statusOnline },
                                    { value: 'offline', label: t.filter.statusOffline },
                                ]}
                            />
                        </div>

                        <div className="iky-monitor__left-section">
                            <div className="iky-monitor__left-label">
                                {isEn ? 'Service term' : 'Thời hạn dịch vụ'}
                            </div>
                            <SearchableSelect
                                value={expFilter}
                                onChange={(val) => setExpFilter?.(val)}
                                searchPlaceholder={isEn ? 'Search term...' : 'Tìm thời hạn...'}
                                emptyText={isEn ? 'No results' : 'Không có kết quả'}
                                options={[
                                    { value: 'all', label: t.filter.statusAll },
                                    { value: 'active', label: isEn ? 'Active (> 30 days)' : 'Đang hiệu lực (> 30 ngày)' },
                                    { value: 'soon', label: isEn ? 'Expiring soon (≤ 30 days)' : 'Sắp hết hạn (≤ 30 ngày)' },
                                    { value: 'expired', label: isEn ? 'Expired' : 'Đã hết hạn' },
                                ]}
                            />
                        </div>

                        <div className="iky-monitor__left-section iky-monitor__left-section--list">
                            <div className="iky-monitor__left-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                                <span>
                                    {t.list.label}{' '}
                                    <span className="iky-monitor__count">({displayDevices.length})</span>
                                </span>
                                <span className="iky-monitor__summary-badges">
                                    <span className="iky-monitor__summary-dot iky-monitor__summary-dot--on">{onlineCount}</span>
                                    <span className="iky-monitor__summary-dot iky-monitor__summary-dot--off">{offlineCount}</span>
                                </span>
                            </div>

                            <div className="iky-monitor__device-list" ref={listContainerRef}>
                                {loadingDevices && <div className="iky-loading">{t.list.loading}</div>}

                                {!loadingDevices && displayDevices.length === 0 && (
                                    <div className="iky-monitor__empty">{t.list.empty}</div>
                                )}

                                {!loadingDevices &&
                                    displayDevices.map((d, idx) => (
                                        <DeviceListItem
                                            key={d._id}
                                            d={d}
                                            idx={idx}
                                            isActive={selectedDevice?._id === d._id}
                                            socForItem={socByImei[d.imei]}
                                            expEntry={d?.imei ? expByImei[String(d.imei).trim()] : null}
                                            isEn={isEn}
                                            unknownPlateText={t.list.unknownPlate}
                                            phoneLabel={t.list.phoneLabel}
                                            onSelectDevice={handleSelectDevice}
                                            searchText={searchText}
                                        />
                                    ))}
                            </div>
                        </div>
                    </div>
                )}

                {leftTab === 'history' && (
                    <div className="iky-monitor__left-body">
                        <div className="iky-monitor__left-section">
                            <div className="iky-monitor__left-label">{t.history.selectVehicleLabel}</div>
                            <SearchableSelect
                                value={historyDeviceId}
                                onChange={(val) => setHistoryDeviceId(val)}
                                placeholder={t.history.selectVehiclePlaceholder}
                                searchPlaceholder={isEn ? 'Search vehicle...' : 'Tìm xe...'}
                                emptyText={isEn ? 'No results' : 'Không có kết quả'}
                                options={[
                                    { value: '', label: t.history.selectVehiclePlaceholder },
                                    ...deviceList.map((d, idx) => ({
                                        value: d._id,
                                        label: `${idx + 1}. ${(d.license_plate || d.imei || t.history.unknown).trim()}${
                                            getDriverName(d)
                                                ? ` - ${isEn ? 'Driver' : 'Tài xế'}: ${getDriverName(d)}`
                                                : ''
                                        }${d.phone_number ? ` - ${d.phone_number}` : ''}`,
                                    })),
                                ]}
                            />
                        </div>

                        <div className="iky-monitor__left-section">
                            <div className="iky-monitor__left-label">{t.history.fromLabel}</div>
                            <CustomDateTimePicker
                                value={historyStart}
                                onChange={setHistoryStart}
                                isEn={isEn}
                            />
                        </div>

                        <div className="iky-monitor__left-section">
                            <div className="iky-monitor__left-label">{t.history.toLabel}</div>
                            <CustomDateTimePicker
                                value={historyEnd}
                                onChange={setHistoryEnd}
                                isEn={isEn}
                            />
                        </div>

                        <button className="iky-monitor__primary-btn" onClick={handleSaveHistoryFilter}>
                            {t.history.saveButton}
                        </button>

                        {historyMessage && (
                            <div
                                className={
                                    'iky-monitor__alert ' +
                                    (historyMessageType === 'error'
                                        ? 'iky-monitor__alert--error'
                                        : 'iky-monitor__alert--success')
                                }
                            >
                                {historyMessage}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </aside>
    );
}
