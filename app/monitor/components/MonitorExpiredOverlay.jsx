'use client';

import React from 'react';
import IkyExpiredMascot from './IkyExpiredMascot';
import './MonitorExpiredOverlay.css';

export default function MonitorExpiredOverlay({ device, expDateLabel, daysLeft, isEn = false }) {
    const plateOrImei = device?.license_plate || device?.imei || '—';
    const overdueDays = typeof daysLeft === 'number' && daysLeft <= 0 ? Math.abs(daysLeft) : null;

    const pillText = isEn
        ? overdueDays != null
            ? `Service expired (${overdueDays}d overdue)`
            : 'Service expired'
        : overdueDays != null
          ? `Đã hết hạn dịch vụ (quá hạn ${overdueDays} ngày)`
          : 'Đã hết hạn dịch vụ';

    return (
        <div className="iky-exp-overlay" role="region" aria-label={isEn ? 'Service expired notice' : 'Thông báo hết hạn dịch vụ'}>
            <div className="iky-exp-card">
                <div className="iky-exp-pill">
                    <span className="iky-exp-pill-dot" />
                    <span>{pillText}</span>
                </div>

                <IkyExpiredMascot size={470} />

                <div className="iky-exp-device-meta">
                    <span className="iky-exp-meta-chip">
                        {isEn ? 'Vehicle' : 'Phương tiện'}: {plateOrImei}
                    </span>
                    {device?.imei && (
                        <span className="iky-exp-meta-chip">IMEI: {device.imei}</span>
                    )}
                    {expDateLabel && (
                        <span className="iky-exp-meta-chip iky-exp-meta-chip--danger">
                            {isEn ? 'Expired on' : 'Hết hạn'}: {expDateLabel}
                        </span>
                    )}
                </div>

                <h2 className="iky-exp-title">
                    {isEn
                        ? 'Please renew to continue using the service'
                        : 'Vui lòng gia hạn để tiếp tục sử dụng dịch vụ'}
                </h2>

                {/* <p className="iky-exp-desc">
                    {isEn
                        ? 'Live map tracking, location history, and remote control are paused while this device subscription is expired.'
                        : 'Bản đồ giám sát, theo dõi vị trí trực tuyến và điều khiển thiết bị đang tạm ngưng cho đến khi thiết bị được gia hạn.'}
                </p> */}
            </div>
        </div>
    );
}
