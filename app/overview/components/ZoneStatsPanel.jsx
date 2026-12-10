/**
 * @file ZoneStatsPanel.jsx
 * @description Bảng thống kê theo vùng (tỉnh/quận) và danh sách xe click-to-focus ngay trên bản đồ.
 */

'use client';

import React, { useState } from 'react';
import ZoneStatsRow from './ZoneStatsRow';

export default function ZoneStatsPanel({
    zones = [],
    deviceRows = [],
    level,
    onClickZone,
    onClickDevice,
    selectedId,
    selectedDeviceImei,
    onGoRoot,
    provinceName,
    onGoProvince,
    isMobile,
    preferDevices = false,
    isEn = false,
}) {
    const [collapsed, setCollapsed] = useState(false);
    const [tabOverride, setTabOverride] = useState(null);
    const t = (vi, en) => (isEn ? en : vi);

    const hasZones = zones && zones.length > 0;
    const hasDevices = deviceRows && deviceRows.length > 0;
    if (!hasZones && !hasDevices) return null;

    const isCollapsed = isMobile ? true : collapsed;
    const activeTab = tabOverride || (preferDevices && hasDevices ? 'devices' : (level === 'device' ? 'devices' : 'zones'));
    const showDeviceList = activeTab === 'devices' && hasDevices;
    const activeRows = showDeviceList ? deviceRows : zones;

    const levelLabel = showDeviceList
        ? t('Danh sách xe', 'Vehicle List')
        : level === 'province'
            ? t('Thống kê theo tỉnh', 'By Province')
            : t('Thống kê theo quận/huyện', 'By District');

    const countBadge = showDeviceList
        ? `${deviceRows.length} ${t('xe', 'units')}`
        : `${zones.length} ${t('vùng', 'zones')}`;

    return (
        <div
            style={{
                position: 'absolute', left: 12, top: 12, zIndex: 1001,
                width: isMobile ? 190 : 244,
                maxHeight: isMobile ? 'calc(100% - 60px)' : 'calc(100% - 116px)',
                display: 'flex', flexDirection: 'column', fontFamily: 'system-ui,sans-serif',
            }}
        >
            {(level === 'district' || level === 'device') && (
                <div style={{
                    background: 'rgba(15,23,42,0.9)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                    borderRadius: '10px 10px 0 0', padding: '5px 10px',
                    display: 'flex', alignItems: 'center', gap: 5,
                    border: '1px solid rgba(255,255,255,0.1)', borderBottomColor: 'rgba(255,255,255,0.04)', flexShrink: 0,
                }}>
                    <button onClick={onGoRoot} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#93c5fd', fontWeight: 600, padding: 0, fontSize: 11 }}>
                        VN
                    </button>
                    <span style={{ color: '#475569', fontSize: 10 }}>›</span>
                    {level === 'district' ? (
                        <span style={{ color: '#e2e8f0', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {provinceName}
                        </span>
                    ) : (
                        <>
                            <button onClick={onGoProvince} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#93c5fd', fontWeight: 500, padding: 0, fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 85 }}>
                                {provinceName}
                            </button>
                            <span style={{ color: '#475569', fontSize: 10 }}>›</span>
                            <span style={{ color: '#e2e8f0', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 90 }}>
                                {zones.find((z) => z.id === selectedId)?.name || t('Quận', 'District')}
                            </span>
                        </>
                    )}
                </div>
            )}

            <div
                onClick={() => !isMobile && setCollapsed(!collapsed)}
                style={{
                    background: 'rgba(15,23,42,0.9)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                    borderRadius: level === 'province' ? (isCollapsed ? 10 : '10px 10px 0 0') : (isCollapsed ? '0 0 10px 10px' : 0),
                    padding: '7px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    cursor: isMobile ? 'default' : 'pointer',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderTop: level === 'district' || level === 'device' ? 'none' : '1px solid rgba(255,255,255,0.1)',
                    borderBottom: isCollapsed ? '1px solid rgba(255,255,255,0.1)' : 'none',
                    userSelect: 'none', gap: 6, flexShrink: 0,
                }}
            >
                <span style={{ fontSize: 10.5, fontWeight: 700, color: '#94a3b8', letterSpacing: '0.3px', textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {levelLabel}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                    <span style={{ fontSize: 10, color: '#cbd5e1', background: 'rgba(255,255,255,0.1)', borderRadius: 4, padding: '1px 6px', fontWeight: 600 }}>
                        {countBadge}
                    </span>
                    {!isMobile && (
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5" style={{ transition: 'transform .2s', transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)' }}>
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                    )}
                </div>
            </div>

            {!isCollapsed && hasZones && hasDevices && (
                <div style={{
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, padding: '4px 6px',
                    background: 'rgba(15,23,42,0.94)', borderLeft: '1px solid rgba(255,255,255,0.1)', borderRight: '1px solid rgba(255,255,255,0.1)',
                    flexShrink: 0,
                }}>
                    <button
                        type="button"
                        onClick={() => setTabOverride('zones')}
                        style={{
                            padding: '3px 6px', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10.5, fontWeight: 700,
                            background: !showDeviceList ? '#2563eb' : 'rgba(255,255,255,0.06)',
                            color: !showDeviceList ? '#fff' : '#94a3b8',
                        }}
                    >
                        {t(`Khu vực (${zones.length})`, `Zones (${zones.length})`)}
                    </button>
                    <button
                        type="button"
                        onClick={() => setTabOverride('devices')}
                        style={{
                            padding: '3px 6px', borderRadius: 5, border: 'none', cursor: 'pointer', fontSize: 10.5, fontWeight: 700,
                            background: showDeviceList ? '#2563eb' : 'rgba(255,255,255,0.06)',
                            color: showDeviceList ? '#fff' : '#94a3b8',
                        }}
                    >
                        {t(`Xe (${deviceRows.length})`, `Vehicles (${deviceRows.length})`)}
                    </button>
                </div>
            )}

            {!isCollapsed && (
                <div style={{
                    background: 'rgba(15,23,42,0.84)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
                    borderRadius: '0 0 10px 10px', border: '1px solid rgba(255,255,255,0.1)', borderTop: 'none',
                    overflowY: 'auto', flex: 1, minHeight: 0,
                }}>
                    {!showDeviceList && (
                        <div style={{
                            display: 'grid', gridTemplateColumns: '1fr 36px 40px 36px',
                            padding: '5px 10px 4px', borderBottom: '1px solid rgba(255,255,255,0.06)',
                            position: 'sticky', top: 0, background: 'rgba(15,23,42,0.95)',
                        }}>
                            <span style={{ fontSize: 9, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>{t('Vùng', 'Zone')}</span>
                            <span style={{ fontSize: 9, color: '#94a3b8', fontWeight: 700, textAlign: 'right' }}>{t('Tổng', 'Tot')}</span>
                            <span style={{ fontSize: 9, color: '#16a34a', fontWeight: 700, textAlign: 'right' }}>● Onl</span>
                            <span style={{ fontSize: 9, color: '#dc2626', fontWeight: 700, textAlign: 'right' }}>● Off</span>
                        </div>
                    )}

                    {activeRows.map((row) => (
                        <ZoneStatsRow
                            key={row.id}
                            zone={row}
                            isSelected={row.isDevice ? row.imei === selectedDeviceImei : row.id === selectedId}
                            onClickZone={row.isDevice ? onClickDevice : onClickZone}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
