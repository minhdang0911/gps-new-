'use client';

import React, { useState, useRef, useEffect } from 'react';
import dayjs from 'dayjs';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

const parseManualDate = (str) => {
    const s = String(str || '').trim();
    if (!s) return null;
    const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmy) {
        const d = dayjs(`${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`);
        return d.isValid() ? d : null;
    }
    const ymd = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
    if (ymd) {
        const d = dayjs(`${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`);
        return d.isValid() ? d : null;
    }
    return null;
};

export default function CustomDatePicker({ value, onChange, placeholder, isEnglish = false, allowClear = true }) {
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState('day'); // 'day' | 'month' | 'year'
    const selected = value ? dayjs(value) : null;
    const [inputText, setInputText] = useState(() => (selected && selected.isValid() ? selected.format('DD/MM/YYYY') : ''));
    const [viewMonth, setViewMonth] = useState(() => (selected && selected.isValid() ? selected : dayjs()).startOf('month'));
    const wrapRef = useRef(null);

    useEffect(() => {
        setInputText(selected && selected.isValid() ? selected.format('DD/MM/YYYY') : '');
        if (selected && selected.isValid()) setViewMonth(selected.startOf('month'));
    }, [value]);

    useEffect(() => {
        if (!open) {
            setMode('day');
            return;
        }
        const onDocClick = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, [open]);

    const handleInputChange = (e) => {
        const val = e.target.value;
        setInputText(val);
        if (!val.trim()) {
            onChange?.(null);
            return;
        }
        const parsed = parseManualDate(val);
        if (parsed) {
            setViewMonth(parsed.startOf('month'));
            onChange?.(parsed);
        }
    };

    const startOfMonth = viewMonth.startOf('month');
    const startDay = (startOfMonth.day() + 6) % 7;
    const daysInMonth = viewMonth.daysInMonth();
    const cells = [];
    for (let i = 0; i < startDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(viewMonth.date(d));

    const weekDays = isEnglish ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const baseYear = Math.floor(viewMonth.year() / 12) * 12;

    return (
        <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    height: 34,
                    padding: '0 10px',
                    borderRadius: 6,
                    border: open ? '1px solid #2563eb' : '1px solid #d9d9d9',
                    boxShadow: open ? '0 0 0 2px rgba(37, 99, 235, 0.12)' : 'none',
                    background: '#ffffff',
                    transition: 'all 0.2s',
                }}
            >
                <input
                    type="text"
                    value={inputText}
                    onFocus={() => setOpen(true)}
                    onChange={handleInputChange}
                    placeholder={placeholder || (isEnglish ? 'DD/MM/YYYY' : 'DD/MM/YYYY')}
                    style={{
                        flex: 1,
                        border: 'none',
                        outline: 'none',
                        background: 'transparent',
                        fontSize: 13.5,
                        color: '#0f172a',
                        minWidth: 0,
                    }}
                />
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {allowClear && inputText && (
                        <X
                            size={13}
                            color="#94a3b8"
                            style={{ cursor: 'pointer' }}
                            onClick={() => {
                                setInputText('');
                                onChange?.(null);
                            }}
                        />
                    )}
                    <Calendar
                        size={14}
                        color="#64748b"
                        style={{ cursor: 'pointer' }}
                        onClick={() => setOpen((o) => !o)}
                    />
                </span>
            </div>

            {open && (
                <div
                    style={{
                        position: 'absolute',
                        top: 'calc(100% + 6px)',
                        left: 0,
                        zIndex: 1050,
                        width: 268,
                        background: '#ffffff',
                        borderRadius: 12,
                        padding: 12,
                        boxShadow: '0 16px 36px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(15, 23, 42, 0.06)',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                        <button
                            type="button"
                            onClick={() => {
                                if (mode === 'year') setViewMonth((m) => m.subtract(12, 'year'));
                                else if (mode === 'month') setViewMonth((m) => m.subtract(1, 'year'));
                                else setViewMonth((m) => m.subtract(1, 'month'));
                            }}
                            style={{ border: 'none', background: '#f1f5f9', borderRadius: 6, width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#334155' }}
                        >
                            <ChevronLeft size={14} />
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <button
                                type="button"
                                onClick={() => setMode((m) => (m === 'month' ? 'day' : 'month'))}
                                style={{ border: 'none', background: mode === 'month' ? '#eff6ff' : 'transparent', color: mode === 'month' ? '#2563eb' : '#0f172a', borderRadius: 6, padding: '2px 6px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                            >
                                {isEnglish ? viewMonth.format('MMM') : `Tháng ${viewMonth.month() + 1}`}
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode((m) => (m === 'year' ? 'day' : 'year'))}
                                style={{ border: 'none', background: mode === 'year' ? '#eff6ff' : 'transparent', color: mode === 'year' ? '#2563eb' : '#0f172a', borderRadius: 6, padding: '2px 6px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                            >
                                {viewMonth.year()}
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                if (mode === 'year') setViewMonth((m) => m.add(12, 'year'));
                                else if (mode === 'month') setViewMonth((m) => m.add(1, 'year'));
                                else setViewMonth((m) => m.add(1, 'month'));
                            }}
                            style={{ border: 'none', background: '#f1f5f9', borderRadius: 6, width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#334155' }}
                        >
                            <ChevronRight size={14} />
                        </button>
                    </div>

                    {mode === 'month' && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, padding: '4px 0' }}>
                            {Array.from({ length: 12 }, (_, i) => {
                                const isCurr = viewMonth.month() === i;
                                return (
                                    <button
                                        key={i}
                                        type="button"
                                        onClick={() => {
                                            setViewMonth((m) => m.month(i));
                                            setMode('day');
                                        }}
                                        style={{
                                            border: 'none',
                                            background: isCurr ? '#2563eb' : '#f8fafc',
                                            color: isCurr ? '#fff' : '#334155',
                                            borderRadius: 8,
                                            padding: '8px 4px',
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {isEnglish ? dayjs().month(i).format('MMM') : `Tháng ${i + 1}`}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {mode === 'year' && (
                        <div style={{ padding: '4px 0' }}>
                            <input
                                type="number"
                                min={1900}
                                max={2100}
                                placeholder={isEnglish ? 'Type year (e.g. 2025)' : 'Nhập năm (vd: 2025)'}
                                defaultValue={viewMonth.year()}
                                onChange={(e) => {
                                    const y = Number(e.target.value);
                                    if (y >= 1900 && y <= 2100) {
                                        setViewMonth((m) => m.year(y));
                                    }
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        setMode('month');
                                    }
                                }}
                                style={{
                                    width: '100%',
                                    height: 28,
                                    marginBottom: 8,
                                    padding: '0 8px',
                                    borderRadius: 6,
                                    border: '1px solid #cbd5e1',
                                    fontSize: 12.5,
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                }}
                            />
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                            {Array.from({ length: 12 }, (_, i) => baseYear + i).map((y) => {
                                const isCurr = viewMonth.year() === y;
                                return (
                                    <button
                                        key={y}
                                        type="button"
                                        onClick={() => {
                                            setViewMonth((m) => m.year(y));
                                            setMode('month');
                                        }}
                                        style={{
                                            border: 'none',
                                            background: isCurr ? '#2563eb' : '#f8fafc',
                                            color: isCurr ? '#fff' : '#334155',
                                            borderRadius: 8,
                                            padding: '8px 4px',
                                            fontSize: 12.5,
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {y}
                                    </button>
                                );
                            })}
                            </div>
                        </div>
                    )}

                    {mode === 'day' && (
                        <>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, textAlign: 'center', marginBottom: 4 }}>
                                {weekDays.map((w) => (
                                    <div key={w} style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', padding: '4px 0' }}>{w}</div>
                                ))}
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, textAlign: 'center' }}>
                                {cells.map((d, idx) => {
                                    if (!d) return <div key={idx} />;
                                    const isSel = selected && selected.isSame(d, 'day');
                                    const isToday = dayjs().isSame(d, 'day');
                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => {
                                                setInputText(d.format('DD/MM/YYYY'));
                                                onChange?.(d);
                                                setOpen(false);
                                            }}
                                            style={{
                                                border: isToday && !isSel ? '1px solid #2563eb' : 'none',
                                                background: isSel ? '#2563eb' : 'transparent',
                                                color: isSel ? '#ffffff' : '#334155',
                                                fontWeight: isSel || isToday ? 700 : 500,
                                                fontSize: 12.5,
                                                height: 30,
                                                borderRadius: 6,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            {d.date()}
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #f1f5f9', textAlign: 'center' }}>
                        <button
                            type="button"
                            onClick={() => {
                                const today = dayjs();
                                setViewMonth(today.startOf('month'));
                                setInputText(today.format('DD/MM/YYYY'));
                                onChange?.(today);
                                setOpen(false);
                            }}
                            style={{ border: 'none', background: 'transparent', color: '#2563eb', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
                        >
                            {isEnglish ? 'Today' : 'Hôm nay'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
