/**
 * @file ActiveFilterChips.jsx
 * @description Thanh hiển thị các bộ lọc đang áp dụng trên Overview kèm nút bỏ lọc nhanh từng mục.
 */

'use client';

import React from 'react';
import { X } from 'lucide-react';
import { formatPeriodLabel } from '../util/expirationStats';

const CHIP_STYLE = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    borderRadius: 99,
    fontSize: 12,
    fontWeight: 600,
    border: '1px solid',
};

export default function ActiveFilterChips({
    regionFilter,
    provinces = [],
    onClearRegion,
    mapFilter,
    expDateFilter,
    expStatusFilter,
    onClearMapFilter,
    distributorFilter,
    distributorOptions = [],
    onClearDistributor,
    displayTotal,
    totalDevices,
    isEn,
}) {
    const t = (vi, en) => (isEn ? en : vi);
    const chips = [];

    if (regionFilter?.checkedProvs?.size > 0) {
        const names = [...regionFilter.checkedProvs]
            .map((id) => provinces.find((p) => String(p.id) === String(id))?.full_name || id);
        const preview = names.length <= 2 ? names.join(', ') : `${names[0]}, ${names[1]} +${names.length - 2}`;
        chips.push({
            key: 'region',
            label: `${t('Khu vực', 'Region')}: ${preview}`,
            bg: '#f0fdfa',
            color: '#0f766e',
            border: '#99f6e4',
            onClear: onClearRegion,
        });
    }

    if (mapFilter && mapFilter !== 'all') {
        const mapLabels = {
            online: t('Trạng thái: Online', 'Status: Online'),
            offline: t('Trạng thái: Offline', 'Status: Offline'),
            expired: t('Hạn: Đã hết hạn', 'Expiry: Expired'),
            soon: t('Hạn: Sắp hết hạn (<30d)', 'Expiry: Expiring (<30d)'),
            exp: expDateFilter
                ? `${t('Kỳ hết hạn', 'Expiry period')}: ${formatPeriodLabel(expDateFilter, undefined, isEn)}`
                : expStatusFilter === 'expired'
                    ? t('Hạn: Đã hết hạn', 'Expiry: Expired')
                    : t('Hạn: Sắp hết hạn (<30d)', 'Expiry: Expiring (<30d)'),
        };
        chips.push({
            key: 'mapFilter',
            label: mapLabels[mapFilter] || mapFilter,
            bg: '#eff6ff',
            color: '#1d4ed8',
            border: '#bfdbfe',
            onClear: onClearMapFilter,
        });
    }

    if (distributorFilter) {
        const distName = distributorOptions.find((o) => o.value === distributorFilter)?.label || distributorFilter;
        chips.push({
            key: 'distributor',
            label: `${t('Đại lý', 'Distributor')}: ${distName}`,
            bg: '#faf5ff',
            color: '#7e22ce',
            border: '#e9d5ff',
            onClear: onClearDistributor,
        });
    }

    if (chips.length === 0) return null;

    const clearAll = () => {
        onClearRegion?.();
        onClearMapFilter?.();
        onClearDistributor?.();
    };

    return (
        <div style={{
            display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8,
            marginBottom: 12, padding: '8px 12px', background: '#ffffff',
            border: '1px solid #e2e8f0', borderRadius: 6,
        }}>
            <span style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>
                {t(`Đang lọc (${displayTotal}/${totalDevices} xe):`, `Filtered (${displayTotal}/${totalDevices} vehicles):`)}
            </span>
            {chips.map((c) => (
                <span key={c.key} style={{ ...CHIP_STYLE, background: c.bg, color: c.color, borderColor: c.border }}>
                    <span>{c.label}</span>
                    <button
                        type="button"
                        onClick={c.onClear}
                        title={t('Bỏ lọc', 'Remove filter')}
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', display: 'flex', alignItems: 'center' }}
                    >
                        <X size={13} />
                    </button>
                </span>
            ))}
            {chips.length > 1 && (
                <button
                    type="button"
                    onClick={clearAll}
                    style={{
                        marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer',
                        fontSize: 12, fontWeight: 600, color: '#64748b', textDecoration: 'underline',
                    }}
                >
                    {t('Xóa tất cả', 'Clear all')}
                </button>
            )}
        </div>
    );
}
