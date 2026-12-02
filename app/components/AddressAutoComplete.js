'use client';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AutoComplete, Input } from 'antd';
import { EnvironmentOutlined } from '@ant-design/icons';

const GOONG_KEYS = [
    process.env.NEXT_PUBLIC_GOONG_API_KEY1,
    process.env.NEXT_PUBLIC_GOONG_API_KEY8,
    process.env.NEXT_PUBLIC_GOONG_API_KEY5,
    process.env.NEXT_PUBLIC_GOONG_API_KEY7,
    process.env.NEXT_PUBLIC_GOONG_API_KEY4,
    process.env.NEXT_PUBLIC_GOONG_API_KEY,
    process.env.NEXT_PUBLIC_GOONG_API_KEY3,
    process.env.NEXT_PUBLIC_GOONG_API_KEY6,
].filter(Boolean);

let goongKeyIndex = 0;
const deadGoongKeys = new Set();

const getActiveKeys = () => GOONG_KEYS.filter((k) => !deadGoongKeys.has(k));

const getCurrentGoongKey = () => {
    const active = getActiveKeys();
    if (!active.length) return null;
    return active[goongKeyIndex % active.length];
};

const moveToNextGoongKey = () => {
    const active = getActiveKeys();
    if (!active.length) return;
    goongKeyIndex = (goongKeyIndex + 1) % active.length;
};

const callGoongAutocompleteWithRotation = async (q, limit = 10, signal) => {
    const activeCount = getActiveKeys().length;
    if (!activeCount) return null;

    for (let i = 0; i < activeCount; i++) {
        const apiKey = getCurrentGoongKey();
        if (!apiKey) break;

        try {
            const params = new URLSearchParams({
                input: q,
                limit: String(limit),
                api_key: apiKey,
                has_deprecated_administrative_unit: 'true',
            });

            const url = `https://rsapi.goong.io/v2/place/autocomplete?${params.toString()}`;
            const res = await fetch(url, { signal });

            if (res.status === 401 || res.status === 403) {
                deadGoongKeys.add(apiKey);
                moveToNextGoongKey();
                continue;
            }
            if (res.status === 429 || !res.ok) {
                moveToNextGoongKey();
                continue;
            }

            const data = await res.json();
            const status = data?.status || data?.error || data?.error_code;
            if (status === 'REQUEST_DENIED' || status === 'PERMISSION_DENIED' || status === 403) {
                deadGoongKeys.add(apiKey);
                moveToNextGoongKey();
                continue;
            }
            if (status === 'OVER_QUERY_LIMIT' || status === 429) {
                moveToNextGoongKey();
                continue;
            }

            return data;
        } catch (err) {
            if (err?.name === 'AbortError') throw err;
            moveToNextGoongKey();
        }
    }

    return null;
};

export default function AddressAutoComplete({ value, onChange, placeholder }) {
    const [innerValue, setInnerValue] = useState(value || '');
    const [options, setOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [fallbackMode, setFallbackMode] = useState(false);
    const [errorCount, setErrorCount] = useState(0);
    const timerRef = useRef(null);
    const abortRef = useRef(null);
    const requestSeqRef = useRef(0);

    useEffect(() => {
        setInnerValue(value || '');
    }, [value]);

    useEffect(() => {
        if (typeof window !== 'undefined' && sessionStorage.getItem('goong_fallback_mode') === 'true') {
            setFallbackMode(true);
        }
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
            if (abortRef.current) abortRef.current.abort();
        };
    }, []);

    const switchToFallbackMode = useCallback(() => {
        setFallbackMode(true);
        setOptions([]);
        setLoading(false);
        if (typeof window !== 'undefined') {
            sessionStorage.setItem('goong_fallback_mode', 'true');
        }
    }, []);

    const fetchSuggestions = useCallback(
        (q) => {
            if (timerRef.current) clearTimeout(timerRef.current);
            if (abortRef.current) abortRef.current.abort();

            if (!q || q.trim().length < 2) {
                setOptions([]);
                setLoading(false);
                return;
            }
            if (fallbackMode) return;

            if (!GOONG_KEYS.length) {
                switchToFallbackMode();
                return;
            }

            const seq = ++requestSeqRef.current;
            timerRef.current = setTimeout(async () => {
                const controller = new AbortController();
                abortRef.current = controller;
                try {
                    setLoading(true);
                    const data = await callGoongAutocompleteWithRotation(q, 10, controller.signal);
                    if (seq !== requestSeqRef.current) return;

                    if (!data) {
                        setErrorCount((prev) => {
                            const next = prev + 1;
                            if (next >= 3) switchToFallbackMode();
                            return next;
                        });
                        setOptions([]);
                        return;
                    }

                    setErrorCount(0);
                    const opts = (data.predictions || []).map((p) => ({
                        label: p.structured_formatting?.main_text
                            ? `${p.structured_formatting.main_text} — ${p.structured_formatting.secondary_text || ''}`
                            : p.description,
                        value: p.description,
                        place_id: p.place_id,
                        raw: p,
                    }));
                    setOptions(opts);
                } catch (err) {
                    if (err?.name === 'AbortError' || seq !== requestSeqRef.current) return;
                    setErrorCount((prev) => {
                        const next = prev + 1;
                        if (next >= 3) switchToFallbackMode();
                        return next;
                    });
                    setOptions([]);
                } finally {
                    if (seq === requestSeqRef.current) setLoading(false);
                }
            }, 150);
        },
        [fallbackMode, switchToFallbackMode],
    );

    if (fallbackMode) {
        return (
            <Input
                value={innerValue}
                onChange={(e) => {
                    const val = e.target.value;
                    setInnerValue(val);
                    onChange?.(val, { place_id: null, raw: null });
                }}
                placeholder={placeholder || 'Nhập địa chỉ'}
                prefix={<EnvironmentOutlined />}
                allowClear
            />
        );
    }

    return (
        <AutoComplete
            value={innerValue}
            options={options}
            filterOption={false}
            style={{ width: '100%' }}
            allowClear
            onSearch={(q) => {
                setInnerValue(q);
                fetchSuggestions(q);
            }}
            onChange={(val, option) => {
                const nextVal = val || '';
                setInnerValue(nextVal);
                onChange?.(nextVal, {
                    place_id: option?.place_id || null,
                    raw: option?.raw || null,
                });
                if (!nextVal) setOptions([]);
            }}
            onSelect={(val, option) => {
                setInnerValue(val);
                onChange?.(val, { place_id: option?.place_id, raw: option?.raw });
            }}
            notFoundContent={loading ? 'Đang tìm...' : null}
        >
            <Input
                placeholder={placeholder || 'Nhập địa chỉ...'}
                prefix={<EnvironmentOutlined />}
            />
        </AutoComplete>
    );
}
