'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import './CustomDateTimePicker.css';

const pad2 = (n) => String(n).padStart(2, '0');

function parseDateTimeLocal(val) {
    if (!val || typeof val !== 'string') return null;
    const match = val.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!match) return null;
    const [, y, m, d, hh, mm] = match;
    const date = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm));
    return Number.isNaN(date.getTime()) ? null : date;
}

function toDateTimeLocal(date) {
    if (!date) return '';
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function formatDisplay(date) {
    if (!date) return '';
    return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

const WEEKDAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const MONTHS_EN = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export default function CustomDateTimePicker({
    value,
    onChange,
    isEn = false,
    placeholder,
    disabled = false,
    className = '',
}) {
    const parsedDate = useMemo(() => parseDateTimeLocal(value), [value]);
    const [open, setOpen] = useState(false);
    const [viewYear, setViewYear] = useState(() => (parsedDate || new Date()).getFullYear());
    const [viewMonth, setViewMonth] = useState(() => (parsedDate || new Date()).getMonth());
    const [popoverPos, setPopoverPos] = useState({ top: 0, left: 0 });

    const containerRef = useRef(null);
    const popoverRef = useRef(null);

    const updatePosition = () => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const popoverHeight = 310;
        const popoverWidth = 320;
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
        if (parsedDate) {
            setViewYear(parsedDate.getFullYear());
            setViewMonth(parsedDate.getMonth());
        }
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);
        return () => {
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
        };
    }, [open, parsedDate]);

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

    const calendarDays = useMemo(() => {
        const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
        const startDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

        const cells = [];
        for (let i = startDayOfWeek - 1; i >= 0; i--) {
            cells.push({
                date: new Date(viewYear, viewMonth - 1, daysInPrevMonth - i),
                outside: true,
            });
        }
        for (let d = 1; d <= daysInMonth; d++) {
            cells.push({
                date: new Date(viewYear, viewMonth, d),
                outside: false,
            });
        }
        const remaining = 42 - cells.length;
        for (let d = 1; d <= remaining; d++) {
            cells.push({
                date: new Date(viewYear, viewMonth + 1, d),
                outside: true,
            });
        }
        return cells;
    }, [viewYear, viewMonth]);

    const today = new Date();
    const activeDate = parsedDate || today;
    const selectedHour = activeDate.getHours();
    const selectedMinute = activeDate.getMinutes();

    const handlePickDay = (dayDate) => {
        const next = new Date(
            dayDate.getFullYear(),
            dayDate.getMonth(),
            dayDate.getDate(),
            selectedHour,
            selectedMinute
        );
        onChange?.(toDateTimeLocal(next));
        setViewYear(dayDate.getFullYear());
        setViewMonth(dayDate.getMonth());
    };

    const handlePickHour = (h) => {
        const base = parsedDate || new Date();
        const next = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, base.getMinutes());
        onChange?.(toDateTimeLocal(next));
    };

    const handlePickMinute = (m) => {
        const base = parsedDate || new Date();
        const next = new Date(base.getFullYear(), base.getMonth(), base.getDate(), base.getHours(), m);
        onChange?.(toDateTimeLocal(next));
    };

    const handleToday = () => {
        const now = new Date();
        onChange?.(toDateTimeLocal(now));
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
    };

    const prevMonth = () => {
        if (viewMonth === 0) {
            setViewMonth(11);
            setViewYear((y) => y - 1);
        } else {
            setViewMonth((m) => m - 1);
        }
    };

    const nextMonth = () => {
        if (viewMonth === 11) {
            setViewMonth(0);
            setViewYear((y) => y + 1);
        } else {
            setViewMonth((m) => m + 1);
        }
    };

    const weekdays = isEn ? WEEKDAYS_EN : WEEKDAYS_VI;
    const monthLabel = isEn
        ? `${MONTHS_EN[viewMonth]} ${viewYear}`
        : `Tháng ${viewMonth + 1}, ${viewYear}`;
    const defaultPlaceholder = isEn ? 'DD/MM/YYYY HH:mm' : 'DD/MM/YYYY HH:mm';

    return (
        <div ref={containerRef} className={`iky-dtp ${className}`}>
            <button
                type="button"
                disabled={disabled}
                onClick={() => !disabled && setOpen((prev) => !prev)}
                className={`iky-dtp__trigger ${open ? 'iky-dtp__trigger--open' : ''}`}
            >
                <span className={`iky-dtp__value ${!parsedDate ? 'iky-dtp__placeholder' : ''}`}>
                    {parsedDate ? formatDisplay(parsedDate) : placeholder || defaultPlaceholder}
                </span>
                <Calendar size={15} className="iky-dtp__icon" />
            </button>

            {open &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={popoverRef}
                        className="iky-dtp__popover"
                        style={{ top: popoverPos.top, left: popoverPos.left }}
                    >
                    <div className="iky-dtp__body">
                        <div className="iky-dtp__calendar">
                            <div className="iky-dtp__header">
                                <button
                                    type="button"
                                    className="iky-dtp__nav-btn"
                                    onClick={prevMonth}
                                    aria-label="Previous month"
                                >
                                    <ChevronLeft size={15} />
                                </button>
                                <span className="iky-dtp__month-label">{monthLabel}</span>
                                <button
                                    type="button"
                                    className="iky-dtp__nav-btn"
                                    onClick={nextMonth}
                                    aria-label="Next month"
                                >
                                    <ChevronRight size={15} />
                                </button>
                            </div>

                            <div className="iky-dtp__weekdays">
                                {weekdays.map((wd) => (
                                    <div key={wd} className="iky-dtp__weekday">
                                        {wd}
                                    </div>
                                ))}
                            </div>

                            <div className="iky-dtp__days">
                                {calendarDays.map(({ date, outside }, idx) => {
                                    const isToday =
                                        date.getFullYear() === today.getFullYear() &&
                                        date.getMonth() === today.getMonth() &&
                                        date.getDate() === today.getDate();
                                    const isSelected =
                                        parsedDate &&
                                        date.getFullYear() === parsedDate.getFullYear() &&
                                        date.getMonth() === parsedDate.getMonth() &&
                                        date.getDate() === parsedDate.getDate();

                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => handlePickDay(date)}
                                            className={`iky-dtp__day ${
                                                outside ? 'iky-dtp__day--outside' : ''
                                            } ${isToday ? 'iky-dtp__day--today' : ''} ${
                                                isSelected ? 'iky-dtp__day--selected' : ''
                                            }`}
                                        >
                                            {date.getDate()}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="iky-dtp__time">
                            <div className="iky-dtp__time-title">
                                <span>{isEn ? 'Hr' : 'Giờ'}</span>
                                <span>{isEn ? 'Min' : 'Phút'}</span>
                            </div>
                            <div className="iky-dtp__time-cols">
                                <div className="iky-dtp__time-col">
                                    {Array.from({ length: 24 }, (_, h) => (
                                        <button
                                            key={h}
                                            type="button"
                                            onClick={() => handlePickHour(h)}
                                            className={`iky-dtp__time-btn ${
                                                selectedHour === h ? 'iky-dtp__time-btn--active' : ''
                                            }`}
                                        >
                                            {pad2(h)}
                                        </button>
                                    ))}
                                </div>
                                <div className="iky-dtp__time-col">
                                    {Array.from({ length: 60 }, (_, m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => handlePickMinute(m)}
                                            className={`iky-dtp__time-btn ${
                                                selectedMinute === m ? 'iky-dtp__time-btn--active' : ''
                                            }`}
                                        >
                                            {pad2(m)}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="iky-dtp__footer">
                        <button type="button" className="iky-dtp__today-btn" onClick={handleToday}>
                            {isEn ? 'Today' : 'Hôm nay'}
                        </button>
                        <button
                            type="button"
                            className="iky-dtp__done-btn"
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
