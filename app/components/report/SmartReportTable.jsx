'use client';

import React, { useMemo } from 'react';
import { Table } from 'antd';
import './SmartReportTable.css';

function getValueByPath(record, dataIndex) {
    if (!record || dataIndex == null) return undefined;
    if (Array.isArray(dataIndex)) {
        return dataIndex.reduce((acc, k) => (acc == null ? undefined : acc[k]), record);
    }
    return record[dataIndex];
}

function defaultSorter(a, b, dataIndex) {
    const va = getValueByPath(a, dataIndex);
    const vb = getValueByPath(b, dataIndex);
    if (va == null && vb == null) return 0;
    if (va == null) return -1;
    if (vb == null) return 1;
    if (typeof va === 'number' && typeof vb === 'number') return va - vb;
    const na = Number(va);
    const nb = Number(vb);
    if (va !== '' && vb !== '' && Number.isFinite(na) && Number.isFinite(nb)) {
        return na - nb;
    }
    return String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: 'base' });
}

function enhanceColumns(columns = [], enableAutoSort = false) {
    return columns.map((col) => {
        if (
            col.key === 'stt' ||
            col.key === 'index' ||
            col.key === '#' ||
            col.key === 'no' ||
            col.key === 'rowIndex'
        ) {
            return { ...col, width: Math.min(Number(col.width) || 48, 48) };
        }
        if (!col || (col.fixed === 'left' && Number(col.width) <= 80)) {
            return col;
        }
        if (col.children) {
            return { ...col, children: enhanceColumns(col.children, enableAutoSort) };
        }
        if (!enableAutoSort || col.sorter !== undefined || !col.dataIndex) return col;
        return {
            ...col,
            sorter: (a, b) => defaultSorter(a, b, col.dataIndex),
        };
    });
}

export default function SmartReportTable({
    loading = false,
    dataSource = [],
    columns = [],
    skeletonRows = 8,
    enableAutoSort = false,
    className = '',
    ...rest
}) {
    const hasData = Array.isArray(dataSource) && dataSource.length > 0;
    const showSkeleton = Boolean(loading) && !hasData;
    const showTopBar = Boolean(loading) && hasData;

    const enhancedColumns = useMemo(
        () => enhanceColumns(columns, enableAutoSort),
        [columns, enableAutoSort]
    );

    const colCount = Math.min(Math.max(columns.length || 6, 4), 10);

    if (showSkeleton) {
        const widths = ['45%', '82%', '68%', '90%', '58%', '74%', '62%', '78%', '55%', '70%'];
        const gridStyle = {
            gridTemplateColumns: `36px repeat(${Math.max(colCount - 1, 1)}, minmax(0, 1fr))`,
        };
        return (
            <div className={`iky-smart-table-wrap ${className}`}>
                <div className="iky-smart-table-bar" />
                <div className="iky-skeleton-table" aria-busy="true">
                    <div className="iky-skeleton-table__head" style={gridStyle}>
                        {Array.from({ length: colCount }, (_, i) => (
                            <div
                                key={i}
                                className="iky-skeleton-cell iky-skeleton-cell--head"
                                style={{ width: i === 0 ? '20px' : widths[i % widths.length] }}
                            />
                        ))}
                    </div>
                    {Array.from({ length: skeletonRows }, (_, r) => (
                        <div key={r} className="iky-skeleton-table__row" style={gridStyle}>
                            {Array.from({ length: colCount }, (_, c) => {
                                const isLast = c === colCount - 1;
                                const delay = `${(r * 0.06 + c * 0.03).toFixed(2)}s`;
                                const w =
                                    c === 0
                                        ? '22px'
                                        : isLast
                                          ? '64px'
                                          : widths[(c + r) % widths.length];
                                return (
                                    <div
                                        key={c}
                                        className={`iky-skeleton-cell ${
                                            isLast ? 'iky-skeleton-cell--pill' : ''
                                        }`}
                                        style={{ width: w, animationDelay: delay }}
                                    />
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div
            className={`iky-smart-table-wrap ${
                showTopBar ? 'iky-smart-table--refreshing' : ''
            } ${className}`}
        >
            {showTopBar && <div className="iky-smart-table-bar" />}
            <Table
                {...rest}
                loading={false}
                dataSource={dataSource}
                columns={enhancedColumns}
            />
        </div>
    );
}
