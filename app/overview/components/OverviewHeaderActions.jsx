'use client';

import React from 'react';
import DistributorSelect from './DistributorSelect';
import ExcelDropdown from './ExcelDropdown';
import RegionFilterPanel from './RegionFilterPanel';
import {
    FleetExpiringIcon,
    IconExcelCustom,
    IconRefreshCustom,
} from '../OverviewIcons';

export default function OverviewHeaderActions({
    isAdmin,
    distributorOptions,
    distributorFilter,
    setDistributorFilter,
    provinces,
    devices,
    cruiseByImei,
    setRegionFilter,
    loading,
    refreshing,
    trackedExpCount,
    expSummary,
    regionFilter,
    regionFilteredDevices,
    onOpenExpStats,
    onExport,
    onRefresh,
    isEn,
}) {
    const t = (vi, en) => (isEn ? en : vi);

    return (
        <div className="ov-header-actions">
            {isAdmin && distributorOptions.length > 0 && (
                <DistributorSelect
                    value={distributorFilter}
                    onChange={setDistributorFilter}
                    options={distributorOptions}
                    isEn={isEn}
                />
            )}
            <RegionFilterPanel
                provinces={provinces}
                devices={devices}
                cruiseByImei={cruiseByImei}
                onApply={setRegionFilter}
                disabled={loading || devices.length === 0}
                isEn={isEn}
            />
            <button
                type="button"
                className="ov-refresh-btn"
                onClick={onOpenExpStats}
                disabled={loading || devices.length === 0}
            >
                <FleetExpiringIcon size={14} color="#d97706" />
                <span>{t('Thống kê hết hạn', 'Expiry Stats')}</span>
                {!loading && trackedExpCount > 0 && (
                    <span
                        style={{
                            background: '#fffbeb',
                            color: '#b45309',
                            border: '1px solid #fde68a',
                            borderRadius: 10,
                            padding: '0 6px',
                            fontSize: 11,
                            fontWeight: 700,
                        }}
                    >
                        {trackedExpCount}
                    </span>
                )}
            </button>
            <button
                type="button"
                className="ov-refresh-btn"
                onClick={() => onExport('soon')}
                disabled={loading || devices.length === 0 || expSummary.soonCount === 0}
                style={{ color: '#b45309', borderColor: '#fde68a', background: '#fffbeb' }}
            >
                <IconExcelCustom />
                <span>{t('Xuất TB sắp hết hạn', 'Export Expiring')}</span>
                {!loading && expSummary.soonCount > 0 && (
                    <span style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', borderRadius: 10, padding: '0 6px', fontSize: 11, fontWeight: 700 }}>
                        {expSummary.soonCount}
                    </span>
                )}
            </button>
            <button
                type="button"
                className="ov-refresh-btn"
                onClick={() => onExport('expired')}
                disabled={loading || devices.length === 0 || expSummary.expiredCount === 0}
                style={{ color: '#dc2626', borderColor: '#fecaca', background: '#fff5f5' }}
            >
                <IconExcelCustom />
                <span>{t('Xuất TB hết hạn', 'Export Expired')}</span>
                {!loading && expSummary.expiredCount > 0 && (
                    <span style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: 10, padding: '0 6px', fontSize: 11, fontWeight: 700 }}>
                        {expSummary.expiredCount}
                    </span>
                )}
            </button>
            <ExcelDropdown
                onExport={onExport}
                disabled={loading || devices.length === 0}
                regionActive={Boolean(regionFilter)}
                regionCount={regionFilteredDevices.length}
                isEn={isEn}
            />
            <button className="ov-refresh-btn" onClick={onRefresh} disabled={refreshing || loading}>
                <IconRefreshCustom spinning={refreshing} size={14} />
                {t('Làm mới', 'Refresh')}
            </button>
        </div>
    );
}
