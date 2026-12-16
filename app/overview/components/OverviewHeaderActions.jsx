'use client';

import React from 'react';
import DistributorSelect from './DistributorSelect';
import ExcelDropdown from './ExcelDropdown';
import RegionFilterPanel from './RegionFilterPanel';
import {
    FleetExpiringIcon,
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
    regionResetKey = 0,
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
    isMerged2025 = false,
    setIsMerged2025,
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
                isMerged2025={isMerged2025}
                setIsMerged2025={setIsMerged2025}
                key={regionResetKey}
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
            <ExcelDropdown
                onExport={onExport}
                disabled={loading || devices.length === 0}
                regionActive={Boolean(regionFilter)}
                regionCount={regionFilteredDevices.length}
                expSummary={expSummary}
                isEn={isEn}
            />
            <button className="ov-refresh-btn" onClick={onRefresh} disabled={refreshing || loading}>
                <IconRefreshCustom spinning={refreshing} size={14} />
                {t('Làm mới', 'Refresh')}
            </button>
        </div>
    );
}
