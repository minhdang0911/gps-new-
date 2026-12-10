'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, Check, X } from 'lucide-react';
import './SearchableSelect.css';

function normalizeText(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .trim();
}

export default function SearchableSelect({
    options = [],
    value,
    onChange,
    placeholder = 'Chọn...',
    searchPlaceholder = 'Tìm kiếm...',
    emptyText = 'Không tìm thấy kết quả',
    className = '',
    disabled = false,
    searchable = true,
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [highlightIndex, setHighlightIndex] = useState(0);
    const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, width: 240 });

    const containerRef = useRef(null);
    const dropdownRef = useRef(null);
    const searchInputRef = useRef(null);

    const updatePosition = () => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const dropdownHeight = 260;
        const spaceBelow = window.innerHeight - rect.bottom;
        const top =
            spaceBelow < dropdownHeight && rect.top > dropdownHeight
                ? Math.max(8, rect.top - dropdownHeight - 4)
                : rect.bottom + 4;
        setDropdownPos({ top, left: rect.left, width: rect.width });
    };

    const selectedOption = useMemo(
        () => options.find((opt) => String(opt.value) === String(value)),
        [options, value]
    );

    const filteredOptions = useMemo(() => {
        if (!searchable || !query.trim()) return options;
        const normQuery = normalizeText(query);
        return options.filter((opt) => normalizeText(opt.label).includes(normQuery));
    }, [options, query, searchable]);

    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (e) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(e.target) &&
                (!dropdownRef.current || !dropdownRef.current.contains(e.target))
            ) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open]);

    useEffect(() => {
        if (open) {
            updatePosition();
            setQuery('');
            setHighlightIndex(0);
            if (searchable) {
                requestAnimationFrame(() => {
                    searchInputRef.current?.focus();
                });
            }
            window.addEventListener('resize', updatePosition);
            window.addEventListener('scroll', updatePosition, true);
            return () => {
                window.removeEventListener('resize', updatePosition);
                window.removeEventListener('scroll', updatePosition, true);
            };
        }
    }, [open, searchable]);

    const handleSelect = (optValue) => {
        onChange?.(optValue);
        setOpen(false);
    };

    const handleKeyDown = (e) => {
        if (disabled) return;
        if (!open) {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                e.preventDefault();
                setOpen(true);
            }
            return;
        }

        if (e.key === 'Escape') {
            e.preventDefault();
            setOpen(false);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlightIndex((prev) =>
                filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0
            );
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightIndex((prev) =>
                filteredOptions.length > 0
                    ? (prev - 1 + filteredOptions.length) % filteredOptions.length
                    : 0
            );
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (filteredOptions[highlightIndex]) {
                handleSelect(filteredOptions[highlightIndex].value);
            }
        }
    };

    return (
        <div
            ref={containerRef}
            className={`iky-select ${className}`}
            onKeyDown={handleKeyDown}
        >
            <button
                type="button"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => !disabled && setOpen((prev) => !prev)}
                className={`iky-select__trigger ${open ? 'iky-select__trigger--open' : ''}`}
            >
                <span className="iky-select__value">
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <ChevronDown
                    size={15}
                    className={`iky-select__chevron ${open ? 'iky-select__chevron--open' : ''}`}
                />
            </button>

            {open &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={dropdownRef}
                        role="listbox"
                        className="iky-select__dropdown"
                        style={{
                            top: dropdownPos.top,
                            left: dropdownPos.left,
                            minWidth: dropdownPos.width,
                            maxWidth: 460,
                        }}
                    >
                    {searchable && (
                        <div className="iky-select__search-wrap">
                            <Search size={14} className="iky-select__search-icon" />
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={query}
                                onChange={(e) => {
                                    setQuery(e.target.value);
                                    setHighlightIndex(0);
                                }}
                                placeholder={searchPlaceholder}
                                className="iky-select__search-input"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setQuery('');
                                        searchInputRef.current?.focus();
                                    }}
                                    className="iky-select__clear-btn"
                                    aria-label="Clear search"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>
                    )}

                    <div className="iky-select__list">
                        {filteredOptions.length === 0 ? (
                            <div className="iky-select__empty">{emptyText}</div>
                        ) : (
                            filteredOptions.map((opt, idx) => {
                                const isSelected = String(opt.value) === String(value);
                                const isHighlighted = idx === highlightIndex;
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onMouseEnter={() => setHighlightIndex(idx)}
                                        onClick={() => handleSelect(opt.value)}
                                        className={`iky-select__option ${
                                            isSelected ? 'iky-select__option--selected' : ''
                                        } ${
                                            isHighlighted ? 'iky-select__option--highlighted' : ''
                                        }`}
                                    >
                                        <span className="iky-select__option-label">
                                            {opt.label}
                                        </span>
                                        {isSelected && (
                                            <Check size={14} className="iky-select__check" />
                                        )}
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
