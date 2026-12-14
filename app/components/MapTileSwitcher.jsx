'use client';

import React, { useState } from 'react';

const MAP_STYLES = [
    {
        key: 'street',
        labelVi: 'Bản đồ',
        labelEn: 'Street',
        url: 'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    },
    {
        key: 'satellite',
        labelVi: 'Vệ tinh',
        labelEn: 'Satellite',
        url: 'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    },
];

export default function MapTileSwitcher({ mapRef, isEn = false, style = {} }) {
    const [activeKey, setActiveKey] = useState('street');
    const [open, setOpen] = useState(false);

    const handleSelect = async (item) => {
        setActiveKey(item.key);
        setOpen(false);
        const map = mapRef?.current;
        if (!map) return;

        const L = (await import('leaflet')).default;
        map.eachLayer((layer) => {
            if (layer instanceof L.TileLayer) {
                map.removeLayer(layer);
            }
        });

        const nextLayer = L.tileLayer(item.url, {
            maxZoom: 20,
            subdomains: item.subdomains,
        });
        nextLayer.addTo(map);
        nextLayer.bringToBack();
    };

    const activeItem = MAP_STYLES.find((s) => s.key === activeKey) || MAP_STYLES[0];

    return (
        <div
            data-html2canvas-ignore="true"
            style={{
                position: 'absolute',
                zIndex: 1200,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 6,
                ...style,
            }}
        >
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                title={isEn ? 'Switch map style' : 'Đổi nền bản đồ'}
                style={{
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
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <defs>
                        <linearGradient id="ikyMapGrad" x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#2563eb" />
                            <stop offset="100%" stopColor="#06b6d4" />
                        </linearGradient>
                    </defs>
                    <path d="M3 6.5L9 4L15 6.5L21 4V17.5L15 20L9 17.5L3 20V6.5Z" fill="url(#ikyMapGrad)" fillOpacity="0.14" stroke="url(#ikyMapGrad)" strokeWidth="1.75" strokeLinejoin="round" />
                    <path d="M9 4V17.5M15 6.5V20" stroke="url(#ikyMapGrad)" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 2.5" />
                    <circle cx="15" cy="10.5" r="2" fill="#2563eb" />
                </svg>
                <span>{isEn ? activeItem.labelEn : activeItem.labelVi}</span>
            </button>

            {open && (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                        padding: 4,
                        borderRadius: 8,
                        border: '1px solid #e5e7eb',
                        background: '#ffffff',
                        boxShadow: '0 8px 20px rgba(15,23,42,0.14)',
                        minWidth: 110,
                    }}
                >
                    {MAP_STYLES.map((item) => {
                        const isActive = item.key === activeKey;
                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => handleSelect(item)}
                                style={{
                                    padding: '6px 10px',
                                    borderRadius: 6,
                                    border: 'none',
                                    background: isActive ? '#eff6ff' : 'transparent',
                                    color: isActive ? '#1d4ed8' : '#374151',
                                    fontSize: 12,
                                    fontWeight: isActive ? 600 : 500,
                                    textAlign: 'left',
                                    cursor: 'pointer',
                                }}
                            >
                                {isEn ? item.labelEn : item.labelVi}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
