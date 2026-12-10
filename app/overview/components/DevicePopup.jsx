/**
 * @file DevicePopup.jsx
 * @description Popup chi tiết thiết bị khi click vào marker trên bản đồ Overview.
 */

'use client';

import React from 'react';
import { isOnlineCruise } from '../util/overviewMapHelpers';

const formatDateTime = (isoStr, isEn) => {
    if (!isoStr) return '—';
    return new Date(isoStr).toLocaleString(isEn ? 'en-US' : 'vi-VN');
};

export default function DevicePopup({ device, cruise, onClose, isEn = false }) {
    if (!device) return null;

    const t = (vi, en) => (isEn ? en : vi);
    const online = isOnlineCruise(cruise);
    const color = online ? '#22c55e' : '#ef4444';
    const hasCoords = Number.isFinite(Number(cruise?.lat)) && Number.isFinite(Number(cruise?.lon));
    const cruiseHref = isEn
        ? `/en/cruise?imei=${encodeURIComponent(device.imei || '')}&deviceId=${encodeURIComponent(device._id || '')}`
        : `/cruise?imei=${encodeURIComponent(device.imei || '')}&deviceId=${encodeURIComponent(device._id || '')}`;
    const monitorHref = isEn
        ? `/en?imei=${encodeURIComponent(device.imei || '')}&deviceId=${encodeURIComponent(device._id || '')}`
        : `/?imei=${encodeURIComponent(device.imei || '')}&deviceId=${encodeURIComponent(device._id || '')}`;

    const savePreselect = () => {
        try {
            localStorage.setItem('iky_preselect_imei', device.imei || '');
            localStorage.setItem('iky_preselect_device_id', device._id || '');
        } catch {}
    };

    return (
        <div
            className="ov-device-popup"
            style={{
                position: 'absolute', top: 12, right: 12, width: 300, zIndex: 1000,
                background: '#fff', borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
                border: '1px solid #e5e7eb', fontFamily: 'system-ui,-apple-system,sans-serif', overflow: 'hidden',
            }}
        >
            <div style={{ padding: '10px 14px', background: color, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff', flexShrink: 0 }} />
                    <span style={{ color: '#fff', fontWeight: 700, fontSize: 14 }}>
                        {device.license_plate || device.imei}
                    </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ background: 'rgba(255,255,255,0.25)', color: '#fff', fontSize: 11, fontWeight: 600, padding: '2px 7px', borderRadius: 9 }}>
                        {online ? 'Online' : 'Offline'}
                    </span>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#fff', fontSize: 17, cursor: 'pointer', lineHeight: 1, padding: '0 2px' }}>
                        ×
                    </button>
                </div>
            </div>

            <div style={{ padding: '10px 14px' }}>
                {!cruise ? (
                    <div style={{ color: '#9ca3af', fontSize: 12, textAlign: 'center', padding: '12px 0' }}>
                        {t('Chưa có dữ liệu hành trình', 'No trip data')}
                    </div>
                ) : (
                    <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                        <tbody>
                            {[
                                ['IMEI', device.imei],
                                [t('Lái xe', 'Driver'), device.driver || '—'],
                                [t('Loại xe', 'Vehicle'), device.vehicle_category_id?.name || '—'],
                                [t('Tọa độ', 'Coords'), hasCoords ? `${Number(cruise.lat).toFixed(5)}, ${Number(cruise.lon).toFixed(5)}` : '—'],
                                [t('Tốc độ', 'Speed'), cruise.spd != null ? `${cruise.spd} km/h` : '—'],
                                ['ODO', cruise.mil != null ? `${Number(cruise.mil).toLocaleString()} km` : '—'],
                                ['ACC', cruise.acc === 1 ? t('Tắt máy', 'Off') : t('Mở máy', 'On')],
                                [t('Cập nhật', 'Updated'), formatDateTime(cruise.updatedAt || cruise.createdAt, isEn)],
                                ...(device.date_exp ? [[t('Hết hạn', 'Expires'), new Date(device.date_exp).toLocaleDateString(isEn ? 'en-US' : 'vi-VN')]] : []),
                            ].map(([k, v]) => (
                                <tr key={k}>
                                    <td style={{ color: '#6b7280', padding: '3px 0', width: 82 }}>{k}</td>
                                    <td style={{ color: '#111827', fontWeight: 500 }}>{v}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <div style={{ display: 'flex', gap: 6, padding: '10px 12px 12px', borderTop: '1px solid #f3f4f6', background: '#fafafa' }}>
                <a
                    href={cruiseHref}
                    onClick={savePreselect}
                    style={{
                        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                        padding: '7px 6px', borderRadius: 8, background: '#eff6ff', border: '1px solid #bfdbfe',
                        color: '#1d4ed8', fontSize: 11.5, fontWeight: 600, textDecoration: 'none', cursor: 'pointer',
                    }}
                >
                    {t('Hành trình 24h', '24h Route')}
                </a>
                <a
                    href={monitorHref}
                    onClick={savePreselect}
                    style={{
                        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                        padding: '7px 6px', borderRadius: 8,
                        background: online ? '#f0fdf4' : '#fef2f2',
                        border: `1px solid ${online ? '#bbf7d0' : '#fecaca'}`,
                        color: online ? '#15803d' : '#dc2626', fontSize: 11.5, fontWeight: 600, textDecoration: 'none', cursor: 'pointer',
                    }}
                >
                    {t('Giám sát', 'Monitor')}
                </a>
                {hasCoords && (
                    <a
                        href={`https://www.google.com/maps?q=${cruise.lat},${cruise.lon}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t('Mở trên Google Maps', 'Open in Google Maps')}
                        style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            padding: '7px 9px', borderRadius: 8, background: '#fff7ed',
                            border: '1px solid #fed7aa', color: '#c2410c', fontSize: 11.5, fontWeight: 700, textDecoration: 'none',
                        }}
                    >
                        Maps
                    </a>
                )}
            </div>
        </div>
    );
}
