'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import dayjs from 'dayjs';
import './CustomDateRangePicker.css';

const pad2 = (n) => String(n).padStart(2, '0');

const WEEKDAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS_EN = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export default function CustomDateRangePicker({
    value,
    onChange,
    isEn = false,
    showTime = true,
    disabled = false,
    className = '',
}) {
    const startVal = Array.isArray(value) && value[0] ? dayjs(value[0]) : null;
    const endVal = Array.isArray(value) && value[1] ? dayjs(value[1]) : null;

    const [open, setOpen] = useState(false);
    const [activeSide, setActiveSide] = useState('start'); // 'start' | 'end'
    const [pickerView, setPickerView] = useState('day'); // 'day' | 'month' | 'year'
    const [viewDate, setViewDate] = useState(() => startVal || dayjs());
    const [popoverPos, setPopoverPos] = useState({ top: 0, left: 0 });

    const containerRef = useRef(null);
    const popoverRef = useRef(null);

    const updatePosition = () => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const popoverHeight = 330;
        const popoverWidth = 340;
        const spaceBelow = window.innerHeight - rect.bottom;
        const top =
            spaceBelow < popoverHeight && rect.top > popoverHeight
                ? Math.max(8, rect.top - popoverHeight - 4)
                : rect.bottom + 4;
        const left = Math.min(rect.left, Math.max(8, window.innerWidth - popoverWidth - 8));
        setPopoverPos({ top, left });
    };

    useEffect(() => {
        if (!open) return;
        updatePosition();
        const target = activeSide === 'start' ? startVal : endVal;
        if (target && target.isValid()) {
            setViewDate(target);
        }
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);
        return () => {
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
        };
    }, [open, activeSide]);

    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (e) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(e.target) &&
                (!popoverRef.current || !popoverRef.current.contains(e.target))
            ) {
                setOpen(false);
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    const viewYear = viewDate.year();
    const viewMonth = viewDate.month();

    const calendarDays = useMemo(() => {
        const firstDay = dayjs(new Date(viewYear, viewMonth, 1));
        const startDayOfWeek = (firstDay.day() + 6) % 7;
        const daysInMonth = firstDay.daysInMonth();
        const prevMonth = firstDay.subtract(1, 'month');
        const daysInPrevMonth = prevMonth.daysInMonth();

        const cells = [];
        for (let i = startDayOfWeek - 1; i >= 0; i--) {
            cells.push({
                date: dayjs(new Date(prevMonth.year(), prevMonth.month(), daysInPrevMonth - i)),
                outside: true,
            });
        }
        for (let d = 1; d <= daysInMonth; d++) {
            cells.push({
                date: dayjs(new Date(viewYear, viewMonth, d)),
                outside: false,
            });
        }
        const remaining = 42 - cells.length;
        const nextMonth = firstDay.add(1, 'month');
        for (let d = 1; d <= remaining; d++) {
            cells.push({
                date: dayjs(new Date(nextMonth.year(), nextMonth.month(), d)),
                outside: true,
            });
        }
        return cells;
    }, [viewYear, viewMonth]);

    const emitChange = (nextStart, nextEnd) => {
        if (!nextStart && !nextEnd) {
            onChange?.(null);
            return;
        }
        onChange?.([nextStart || null, nextEnd || null]);
    };

    const handlePickDay = (day) => {
        const currentTarget = activeSide === 'start' ? startVal : endVal;
        const baseTime = currentTarget && currentTarget.isValid()
            ? currentTarget
            : activeSide === 'start'
              ? dayjs().startOf('day')
              : dayjs().endOf('day');

        const picked = day
            .hour(baseTime.hour())
            .minute(baseTime.minute())
            .second(activeSide === 'start' ? 0 : 59);

        if (activeSide === 'start') {
            if (endVal && picked.isAfter(endVal)) {
                emitChange(picked, picked.endOf('day'));
            } else {
                emitChange(picked, endVal);
            }
            setActiveSide('end');
        } else {
            if (startVal && picked.isBefore(startVal)) {
                emitChange(picked.startOf('day'), picked);
            } else {
                emitChange(startVal, picked);
            }
        }
    };

    const handlePickHour = (h) => {
        const currentTarget = (activeSide === 'start' ? startVal : endVal) || dayjs();
        const next = currentTarget.hour(h);
        if (activeSide === 'start') {
            emitChange(next, endVal);
        } else {
            emitChange(startVal, next);
        }
    };

    const handlePickMinute = (m) => {
        const currentTarget = (activeSide === 'start' ? startVal : endVal) || dayjs();
        const next = currentTarget.minute(m);
        if (activeSide === 'start') {
            emitChange(next, endVal);
        } else {
            emitChange(startVal, next);
        }
    };

    const activeDate = (activeSide === 'start' ? startVal : endVal) || dayjs();
    const selectedHour = activeDate.hour();
    const selectedMinute = activeDate.minute();

    const displayFormat = showTime ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY';
    const startPlaceholder = isEn ? 'Start date' : 'Ngày bắt đầu';
    const endPlaceholder = isEn ? 'End date' : 'Ngày kết thúc';

    const weekdays = isEn ? WEEKDAYS_EN : WEEKDAYS_VI;
    const monthLabel = isEn
        ? `${MONTHS_EN[viewMonth]} ${viewYear}`
        : `Tháng ${viewMonth + 1}, ${viewYear}`;

    return (
        <div ref={containerRef} className={`iky-drp ${className}`}>
            <button
                type="button"
                disabled={disabled}
                onClick={() => !disabled && setOpen((prev) => !prev)}
                className={`iky-drp__trigger ${open ? 'iky-drp__trigger--open' : ''}`}
            >
                <div className="iky-drp__inputs">
                    <span className={`iky-drp__part ${!startVal ? 'iky-drp__part--placeholder' : ''}`}>
                        {startVal && startVal.isValid() ? startVal.format(displayFormat) : startPlaceholder}
                    </span>
                    <span className="iky-drp__sep">→</span>
                    <span className={`iky-drp__part ${!endVal ? 'iky-drp__part--placeholder' : ''}`}>
                        {endVal && endVal.isValid() ? endVal.format(displayFormat) : endPlaceholder}
                    </span>
                </div>
                <div className="iky-drp__actions">
                    {(startVal || endVal) && !disabled && (
                        <span
                            role="button"
                            tabIndex={0}
                            className="iky-drp__clear"
                            onClick={(e) => {
                                e.stopPropagation();
                                emitChange(null, null);
                            }}
                            aria-label="Clear"
                        >
                            <X size={13} />
                        </span>
                    )}
                    <Calendar size={15} className="iky-drp__icon" />
                </div>
            </button>

            {open &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={popoverRef}
                        className="iky-drp__popover"
                        style={{ top: popoverPos.top, left: popoverPos.left }}
                    >
                    <div className="iky-drp__tabs">
                        <button
                            type="button"
                            onClick={() => setActiveSide('start')}
                            className={`iky-drp__tab ${activeSide === 'start' ? 'iky-drp__tab--active' : ''}`}
                        >
                            {startPlaceholder}
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSide('end')}
                            className={`iky-drp__tab ${activeSide === 'end' ? 'iky-drp__tab--active' : ''}`}
                        >
                            {endPlaceholder}
                        </button>
                    </div>

                    <div className="iky-drp__body">
                        <div className="iky-drp__calendar">
                            <div className="iky-drp__header">
                                <button
                                    type="button"
                                    className="iky-drp__nav-btn"
                                    onClick={() => setViewDate((d) => d.subtract(1, 'month'))}
                                >
                                    <ChevronLeft size={15} />
                                </button>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                    <button
                                        type="button"
                                        onClick={() => setPickerView((v) => (v === 'month' ? 'day' : 'month'))}
                                        style={{
                                            border: '1px solid #e5e7eb',
                                            borderRadius: 6,
                                            padding: '2px 7px',
                                            fontSize: 12,
                                            fontWeight: 600,
                                            color: pickerView === 'month' ? '#1d4ed8' : '#111827',
                                            background: pickerView === 'month' ? '#eff6ff' : '#f9fafb',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {isEn ? MONTHS_EN[viewMonth].slice(0, 3) : `Tháng ${viewMonth + 1}`}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPickerView((v) => (v === 'year' ? 'day' : 'year'))}
                                        style={{
                                            border: '1px solid #e5e7eb',
                                            borderRadius: 6,
                                            padding: '2px 7px',
                                            fontSize: 12,
                                            fontWeight: 600,
                                            color: pickerView === 'year' ? '#1d4ed8' : '#111827',
                                            background: pickerView === 'year' ? '#eff6ff' : '#f9fafb',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {viewYear}
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    className="iky-drp__nav-btn"
                                    onClick={() => setViewDate((d) => d.add(1, 'month'))}
                                >
                                    <ChevronRight size={15} />
                                </button>
                            </div>

                            {pickerView === 'month' ? (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, padding: '6px 0' }}>
                                    {Array.from({ length: 12 }, (_, m) => {
                                        const active = m === viewMonth;
                                        return (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => {
                                                    setViewDate((d) => d.month(m));
                                                    setPickerView('day');
                                                }}
                                                style={{
                                                    padding: '8px 4px',
                                                    borderRadius: 6,
                                                    border: 'none',
                                                    background: active ? '#2563eb' : '#f9fafb',
                                                    color: active ? '#fff' : '#374151',
                                                    fontSize: 12,
                                                    fontWeight: active ? 600 : 500,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                {isEn ? MONTHS_EN[m].slice(0, 3) : `Tháng ${m + 1}`}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : pickerView === 'year' ? (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, padding: '6px 0' }}>
                                    {Array.from({ length: 12 }, (_, i) => new Date().getFullYear() - 11 + i).map((y) => {
                                        const active = y === viewYear;
                                        return (
                                            <button
                                                key={y}
                                                type="button"
                                                onClick={() => {
                                                    setViewDate((d) => d.year(y));
                                                    setPickerView('day');
                                                }}
                                                style={{
                                                    padding: '8px 4px',
                                                    borderRadius: 6,
                                                    border: 'none',
                                                    background: active ? '#2563eb' : '#f9fafb',
                                                    color: active ? '#fff' : '#374151',
                                                    fontSize: 12,
                                                    fontWeight: active ? 600 : 500,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                {y}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <>
                                    <div className="iky-drp__weekdays">
                                        {weekdays.map((wd) => (
                                            <div key={wd} className="iky-drp__weekday">
                                                {wd}
                                            </div>
                                        ))}
                                    </div>

                                    <div className="iky-drp__days">
                                        {calendarDays.map(({ date, outside }, idx) => {
                                            const isFuture = date.isAfter(dayjs(), 'day');
                                            const isStart = startVal && date.isSame(startVal, 'day');
                                            const isEnd = endVal && date.isSame(endVal, 'day');
                                            const isInRange =
                                                startVal &&
                                                endVal &&
                                                date.isAfter(startVal, 'day') &&
                                                date.isBefore(endVal, 'day');

                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    disabled={isFuture}
                                                    onClick={() => !isFuture && handlePickDay(date)}
                                                    className={`iky-drp__day ${
                                                        outside ? 'iky-drp__day--outside' : ''
                                                    } ${isInRange ? 'iky-drp__day--in-range' : ''} ${
                                                        isStart || isEnd ? 'iky-drp__day--selected' : ''
                                                    }`}
                                                    style={isFuture ? { opacity: 0.35, cursor: 'not-allowed' } : undefined}
                                                >
                                                    {date.date()}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </>
                            )}
                        </div>

                        {showTime && (
                            <div className="iky-drp__time">
                                <div className="iky-drp__time-title">
                                    <span>{isEn ? 'Hr' : 'Giờ'}</span>
                                    <span>{isEn ? 'Min' : 'Phút'}</span>
                                </div>
                                <div className="iky-drp__time-cols">
                                    <div className="iky-drp__time-col">
                                        {Array.from({ length: 24 }, (_, h) => (
                                            <button
                                                key={h}
                                                type="button"
                                                onClick={() => handlePickHour(h)}
                                                className={`iky-drp__time-btn ${
                                                    selectedHour === h ? 'iky-drp__time-btn--active' : ''
                                                }`}
                                            >
                                                {pad2(h)}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="iky-drp__time-col">
                                        {Array.from({ length: 60 }, (_, m) => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => handlePickMinute(m)}
                                                className={`iky-drp__time-btn ${
                                                    selectedMinute === m ? 'iky-drp__time-btn--active' : ''
                                                }`}
                                            >
                                                {pad2(m)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="iky-drp__footer">
                        <button
                            type="button"
                            className="iky-drp__clear-footer"
                            onClick={() => emitChange(null, null)}
                        >
                            {isEn ? 'Clear' : 'Xoá'}
                        </button>
                        <button
                            type="button"
                            className="iky-drp__done-btn"
                            onClick={() => setOpen(false)}
                        >
                            {isEn ? 'Done' : 'Xong'}
                        </button>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
