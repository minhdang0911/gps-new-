'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useIsEn } from '../../hooks/useLang';
import {
    buildCalendarCells,
    buildQuickPresets,
    formatDateToKey,
    formatMonthToKey,
    formatTriggerDisplay,
    getPickerLocale,
    parseInitialViewDate,
} from './smartDatePickerUtils';
import './SmartDatePicker.css';

export default function SmartDatePicker({
    mode = 'day',
    value = '',
    onChange,
    placeholder,
    isEn: isEnProp,
    highlightedCounts = {},
    width = 220,
}) {
    const langIsEn = useIsEn();
    const isEn = typeof isEnProp === 'boolean' ? isEnProp : langIsEn;
    const locale = getPickerLocale(isEn);

    const [open, setOpen] = useState(false);
    const [viewLevel, setViewLevel] = useState(mode);
    const [{ year, month }, setCursor] = useState(() => parseInitialViewDate(value));
    const rootRef = useRef(null);

    useEffect(() => {
        setViewLevel(mode);
        if (value) setCursor(parseInitialViewDate(value));
    }, [mode, value]);

    useEffect(() => {
        if (!open) return undefined;
        const onDocDown = (e) => {
            if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
        };
        const onEsc = (e) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onDocDown);
        document.addEventListener('keydown', onEsc);
        return () => {
            document.removeEventListener('mousedown', onDocDown);
            document.removeEventListener('keydown', onEsc);
        };
    }, [open]);

    const todayKey = useMemo(() => formatDateToKey(new Date()), []);
    const cells = useMemo(() => buildCalendarCells(year, month), [year, month]);
    const presets = useMemo(() => buildQuickPresets(mode, isEn), [mode, isEn]);
    const decadeStart = Math.floor(year / 12) * 12;
    const years = useMemo(() => Array.from({ length: 12 }, (_, idx) => decadeStart + idx), [decadeStart]);

    const selectPeriod = (nextKey) => {
        onChange?.(nextKey);
        setOpen(false);
    };

    const handleStep = (delta) => {
        if (viewLevel === 'year') {
            setCursor((cur) => ({ ...cur, year: cur.year + delta * 12 }));
        } else if (viewLevel === 'month') {
            setCursor((cur) => ({ ...cur, year: cur.year + delta }));
        } else {
            setCursor((cur) => {
                const d = new Date(cur.year, cur.month + delta, 1);
                return { year: d.getFullYear(), month: d.getMonth() };
            });
        }
    };

    const handleJumpToday = () => {
        const now = new Date();
        setCursor({ year: now.getFullYear(), month: now.getMonth() });
        setViewLevel(mode);
    };

    const headerTitle =
        viewLevel === 'year'
            ? `${decadeStart} - ${decadeStart + 11}`
            : viewLevel === 'month'
              ? (isEn ? String(year) : `Năm ${year}`)
              : isEn
                ? `${locale.monthsFull[month]} ${year}`
                : `${locale.monthsFull[month]}, ${year}`;

    const displayValue = formatTriggerDisplay(value, mode, isEn);

    return (
        <div ref={rootRef} className="iky-sdp" style={{ width }}>
            <div
                role="button"
                tabIndex={0}
                onClick={() => setOpen((cur) => !cur)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setOpen((cur) => !cur); }}
                className={`iky-sdp__trigger ${open ? 'iky-sdp__trigger--open' : ''}`}
            >
                <Calendar size={14} color="#64748b" />
                {displayValue ? (
                    <span className="iky-sdp__value">{displayValue}</span>
                ) : (
                    <span className="iky-sdp__placeholder">{placeholder || locale.today}</span>
                )}
                {value && (
                    <button
                        type="button"
                        className="iky-sdp__clear"
                        onClick={(e) => { e.stopPropagation(); onChange?.(''); }}
                        title={locale.clear}
                    >
                        <X size={11} />
                    </button>
                )}
            </div>

            {open && (
                <div className="iky-sdp__popover">
                    <div className="iky-sdp__sidebar">
                        <div className="iky-sdp__presets">
                            {presets.map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    className={`iky-sdp__preset-btn ${value === p.key ? 'iky-sdp__preset-btn--active' : ''}`}
                                    onClick={() => selectPeriod(p.key)}
                                >
                                    <span>{p.label}</span>
                                    <span className="iky-sdp__preset-hint">{p.hint}</span>
                                </button>
                            ))}
                        </div>
                        <button type="button" className="iky-sdp__footer-btn" onClick={() => selectPeriod('')}>
                            <span>{locale.clear}</span>
                        </button>
                    </div>

                    <div className="iky-sdp__calendar">
                        <div className="iky-sdp__cal-header">
                            <button
                                type="button"
                                className="iky-sdp__cal-title"
                                onClick={() => setViewLevel((cur) => (cur === 'day' ? 'month' : 'year'))}
                            >
                                {headerTitle}
                            </button>
                            <div className="iky-sdp__cal-actions">
                                <button type="button" className="iky-sdp__today-btn" onClick={handleJumpToday}>
                                    {mode === 'year' ? locale.thisYear : mode === 'month' ? locale.thisMonth : locale.today}
                                </button>
                                <button type="button" className="iky-sdp__nav-btn" onClick={() => handleStep(-1)} aria-label="Previous">
                                    <ChevronUp size={15} />
                                </button>
                                <button type="button" className="iky-sdp__nav-btn" onClick={() => handleStep(1)} aria-label="Next">
                                    <ChevronDown size={15} />
                                </button>
                            </div>
                        </div>

                        {viewLevel === 'day' && (
                            <>
                                <div className="iky-sdp__weekdays">
                                    {locale.weekdays.map((wd) => (
                                        <div key={wd} className="iky-sdp__weekday">{wd}</div>
                                    ))}
                                </div>
                                <div className="iky-sdp__grid-7">
                                    {cells.map((cell) => {
                                        const isSelected = value === cell.dateKey;
                                        const isToday = cell.dateKey === todayKey;
                                        const count = highlightedCounts[cell.dateKey] || 0;
                                        const cls = [
                                            'iky-sdp__day-cell',
                                            !cell.inMonth && 'iky-sdp__day-cell--muted',
                                            isToday && !isSelected && 'iky-sdp__day-cell--today',
                                            isSelected && 'iky-sdp__day-cell--selected',
                                        ].filter(Boolean).join(' ');
                                        return (
                                            <button
                                                key={cell.dateKey}
                                                type="button"
                                                className={cls}
                                                title={count > 0 ? `${count} ${isEn ? 'device(s)' : 'xe'}` : undefined}
                                                onClick={() => selectPeriod(cell.dateKey)}
                                            >
                                                <span>{cell.day}</span>
                                                {count > 0 && <span className="iky-sdp__dot" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        {viewLevel !== 'day' && (
                            <div className="iky-sdp__grid-3">
                                {(viewLevel === 'month'
                                    ? locale.monthsShort.map((label, idx) => ({ key: formatMonthToKey(year, idx), label, onPick: () => (mode === 'month' ? selectPeriod(formatMonthToKey(year, idx)) : (setCursor({ year, month: idx }), setViewLevel('day'))) }))
                                    : years.map((yr) => ({ key: String(yr), label: String(yr), onPick: () => (mode === 'year' ? selectPeriod(String(yr)) : (setCursor((cur) => ({ ...cur, year: yr })), setViewLevel('month'))) }))
                                ).map((item) => {
                                    const count = highlightedCounts[item.key] || 0;
                                    const isSelected = value === item.key;
                                    return (
                                        <button
                                            key={item.key}
                                            type="button"
                                            className={`iky-sdp__period-cell ${isSelected ? 'iky-sdp__period-cell--selected' : ''}`}
                                            title={count > 0 ? `${count} ${isEn ? 'device(s)' : 'xe'}` : undefined}
                                            onClick={item.onPick}
                                        >
                                            <span>{item.label}</span>
                                            {count > 0 && <span className="iky-sdp__dot" />}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
