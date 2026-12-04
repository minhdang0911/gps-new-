'use client';

import React from 'react';

export const pdfStyles = {
    box: {
        border: '1px solid #cbd5e1',
        borderRadius: 4,
        padding: '10px 12px',
        background: '#ffffff',
    },
    secTitle: {
        margin: '0 0 8px 0',
        fontSize: 13.5,
        fontWeight: 700,
        color: '#111827',
        borderBottom: '1px solid #cbd5e1',
        paddingBottom: 4,
    },
    tdLabel: {
        padding: '5px 8px',
        border: '1px solid #d1d5db',
        background: '#ffffff',
        fontWeight: 600,
        color: '#111827',
        fontSize: 11.5,
        width: '22%',
    },
    tdVal: {
        padding: '5px 8px',
        border: '1px solid #d1d5db',
        background: '#ffffff',
        color: '#111827',
        fontSize: 11.5,
        width: '28%',
        wordBreak: 'break-word',
    },
};

export function PdfCheckbox({ checked, label, sub }) {
    return (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, marginBottom: 4, fontSize: 11.5, lineHeight: 1.4 }}>
            <span
                style={{
                    width: 13,
                    height: 13,
                    marginTop: 2,
                    borderRadius: 2,
                    border: '1.5px solid #374151',
                    background: '#ffffff',
                    color: '#111827',
                    fontSize: 10,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                }}
            >
                {checked ? '✓' : ''}
            </span>
            <span style={{ color: '#111827' }}>
                {label}
                {sub ? <span style={{ color: '#4b5563', marginLeft: 5 }}>{sub}</span> : null}
            </span>
        </div>
    );
}

export function StatusBadge({ ok, lang }) {
    if (ok === null || ok === undefined) {
        return <span style={{ color: '#6b7280', fontSize: 11 }}>--</span>;
    }
    const text = lang === 'en' ? (ok ? 'PASS' : 'FAIL') : ok ? 'ĐẠT' : 'CHƯA ĐẠT';
    return (
        <span
            style={{
                display: 'inline-block',
                padding: '1px 7px',
                borderRadius: 3,
                fontSize: 10.5,
                fontWeight: 700,
                background: '#ffffff',
                color: '#111827',
                border: '1px solid #9ca3af',
            }}
        >
            {text}
        </span>
    );
}
