'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button, Input, Modal, Pagination, Segmented, Tag } from 'antd';
import SmartDatePicker from '../../components/common/SmartDatePicker';
import { formatPeriodLabel, matchesPeriodKey, summarizeExpirations } from '../util/expirationStats';

const STATUS_STYLE = {
    expired: { color: 'red', vi: 'Đã hết hạn', en: 'Expired' },
    soon: { color: 'orange', vi: 'Sắp hết hạn', en: 'Expiring soon' },
    active: { color: 'green', vi: 'Còn hạn', en: 'Active' },
};

const PICKER_CONFIG = {
    day: { viTitle: 'Thống kê theo ngày', enTitle: 'By Date', viPlaceholder: 'Chọn ngày (vd: 02/02/2026)', enPlaceholder: 'Pick date' },
    month: { viTitle: 'Thống kê theo tháng', enTitle: 'By Month', viPlaceholder: 'Chọn tháng (vd: 06/2027)', enPlaceholder: 'Pick month' },
    year: { viTitle: 'Thống kê theo năm', enTitle: 'By Year', viPlaceholder: 'Chọn năm (vd: 2027)', enPlaceholder: 'Pick year' },
};

export default function ExpirationStatsModal({ open, onClose, devices = [], onFilterMap, onExport, isEn }) {
    const t = (vi, en) => (isEn ? en : vi);
    const [groupBy, setGroupBy] = useState('day');
    const [selectedPeriodKey, setSelectedPeriodKey] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchText, setSearchText] = useState('');
    const [page, setPage] = useState(1);
    const [nowMs, setNowMs] = useState(() => Date.now());

    useEffect(() => {
        if (!open) return;
        const id = setTimeout(() => setNowMs(Date.now()), 0);
        return () => clearTimeout(id);
    }, [open]);

    const summary = useMemo(() => summarizeExpirations(devices, nowMs, { groupBy, isEn }), [devices, nowMs, groupBy, isEn]);
    const scopedDevices = useMemo(
        () => (statusFilter === 'all' ? summary.devicesWithExp : summary.devicesWithExp.filter((d) => d.__expStatus === statusFilter)),
        [summary.devicesWithExp, statusFilter]
    );
    const scopedSummary = useMemo(
        () => (statusFilter === 'all' ? summary : summarizeExpirations(scopedDevices, nowMs, { groupBy, isEn })),
        [statusFilter, summary, scopedDevices, nowMs, groupBy, isEn]
    );
    const cfg = PICKER_CONFIG[groupBy] || PICKER_CONFIG.day;

    const selectedPeriodCount = useMemo(() => {
        if (!selectedPeriodKey) return 0;
        const found = scopedSummary.dateGroups.find((g) => g.dateKey === selectedPeriodKey);
        return found ? found.count : 0;
    }, [scopedSummary.dateGroups, selectedPeriodKey]);

    const filteredDevices = useMemo(() => {
        const kw = searchText.trim().toLowerCase();
        return scopedDevices
            .filter((d) => {
                if (selectedPeriodKey && !matchesPeriodKey(d.__expDateKey, selectedPeriodKey)) return false;
                if (!kw) return true;
                return (d.imei || '').toLowerCase().includes(kw) || (d.license_plate || '').toLowerCase().includes(kw) || (d.driver || '').toLowerCase().includes(kw);
            })
            .sort((a, b) => a.__expDateKey.localeCompare(b.__expDateKey));
    }, [scopedDevices, selectedPeriodKey, searchText]);

    const paginatedDevices = useMemo(() => filteredDevices.slice((page - 1) * 50, page * 50), [filteredDevices, page]);

    const highlightedCounts = useMemo(() => {
        const map = {};
        for (const g of scopedSummary.dateGroups) map[g.dateKey] = g.count;
        return map;
    }, [scopedSummary.dateGroups]);

    const handleDatePick = (nextKey) => {
        setSelectedPeriodKey(nextKey || '');
        setPage(1);
    };

    const handleStatusChange = (nextStatus) => {
        setStatusFilter(nextStatus);
        setSelectedPeriodKey('');
        setSearchText('');
        setPage(1);
    };

    const handleGroupByChange = (nextGroupBy) => {
        setGroupBy(nextGroupBy);
        setSelectedPeriodKey('');
        setPage(1);
    };

    const statusPills = [
        { key: 'all', color: '#1d4ed8', label: `${t('Tất cả', 'All')}: ${summary.total}` },
        { key: 'expired', color: '#dc2626', label: `${t('Đã hết hạn', 'Expired')}: ${summary.expiredCount}` },
        { key: 'soon', color: '#d97706', label: `${t('Sắp hết hạn (<=30 ngày)', 'Expiring <=30d')}: ${summary.soonCount}` },
        { key: 'active', color: '#16a34a', label: `${t('Còn hạn (>30 ngày)', 'Active >30d')}: ${summary.activeCount}` },
    ];

    const formatGroupRange = (g) => {
        if (g.daysLeft <= 0 && g.maxDaysLeft <= 0) return t('Đã quá hạn', 'Overdue');
        if (g.daysLeft <= 0) return t('Có xe đã quá hạn', 'Includes overdue');
        if (g.daysLeft === g.maxDaysLeft) return t(`Còn ${g.daysLeft} ngày`, `${g.daysLeft}d left`);
        return t(`Còn ${g.daysLeft}–${g.maxDaysLeft} ngày`, `${g.daysLeft}–${g.maxDaysLeft}d left`);
    };

    return (
        <Modal
            open={open}
            onCancel={onClose}
            footer={null}
            width={920}
            title={t('Thống kê thiết bị hết hạn', 'Device Expiration Statistics')}
            destroyOnClose={false}
        >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {statusPills.map((p) => {
                        const active = statusFilter === p.key;
                        return (
                            <button
                                key={p.key}
                                type="button"
                                onClick={() => handleStatusChange(p.key)}
                                style={{
                                    padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                    border: `1px solid ${active ? p.color : '#e2e8f0'}`,
                                    background: active ? `${p.color}15` : '#f8fafc',
                                    color: active ? p.color : '#475569',
                                }}
                            >
                                {p.label}
                            </button>
                        );
                    })}
                </div>
                <Segmented
                    size="small"
                    value={groupBy}
                    onChange={handleGroupByChange}
                    options={[
                        { label: t('Theo ngày', 'Day'), value: 'day' },
                        { label: t('Theo tháng', 'Month'), value: 'month' },
                        { label: t('Theo năm', 'Year'), value: 'year' },
                    ]}
                />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 12 }}>
                <SmartDatePicker
                    mode={groupBy}
                    value={selectedPeriodKey}
                    onChange={handleDatePick}
                    placeholder={t(cfg.viPlaceholder, cfg.enPlaceholder)}
                    isEn={isEn}
                    highlightedCounts={highlightedCounts}
                    width={220}
                />
                <Input
                    value={searchText}
                    onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
                    allowClear
                    placeholder={t('Tìm theo IMEI / biển số / tài xế...', 'Search IMEI / plate / driver...')}
                    style={{ width: 250 }}
                />
                {selectedPeriodKey && (
                    <div style={{ padding: '5px 12px', borderRadius: 8, background: selectedPeriodCount > 0 ? '#fffbeb' : '#f8fafc', border: `1px solid ${selectedPeriodCount > 0 ? '#fde68a' : '#e2e8f0'}`, fontSize: 12.5, fontWeight: 600, color: '#0f172a' }}>
                        {t(
                            `${formatPeriodLabel(selectedPeriodKey, groupBy, false)} có ${selectedPeriodCount} thiết bị đến hạn`,
                            `${formatPeriodLabel(selectedPeriodKey, groupBy, true)}: ${selectedPeriodCount} device(s) due`
                        )}
                    </div>
                )}
                <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                    {onExport && (statusFilter === 'soon' || statusFilter === 'expired') && filteredDevices.length > 0 && (
                        <Button size="small" onClick={() => onExport(statusFilter)}>
                            {statusFilter === 'expired'
                                ? t('Xuất Excel hết hạn', 'Export expired')
                                : t('Xuất Excel sắp hết hạn', 'Export expiring soon')}
                        </Button>
                    )}
                    {onFilterMap && filteredDevices.length > 0 && (
                        <Button type="primary" size="small" onClick={() => onFilterMap({ dateKey: selectedPeriodKey, status: statusFilter })}>
                            {t(`Lọc ${filteredDevices.length} xe trên bản đồ`, `Show ${filteredDevices.length} on map`)}
                        </Button>
                    )}
                </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ flex: '1 1 240px', maxHeight: 400, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
                    <div style={{ padding: '8px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: 12, fontWeight: 700, color: '#334155' }}>
                        {t(cfg.viTitle, cfg.enTitle)} ({scopedSummary.dateGroups.length})
                    </div>
                    {scopedSummary.dateGroups.length === 0 ? (
                        <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 12 }}>{t('Chưa có dữ liệu hạn sử dụng', 'No expiration records')}</div>
                    ) : (
                        scopedSummary.dateGroups.map((g) => {
                            const isSelected = selectedPeriodKey === g.dateKey;
                            return (
                                <button
                                    key={g.dateKey}
                                    type="button"
                                    onClick={() => { setSelectedPeriodKey(isSelected ? '' : g.dateKey); setPage(1); }}
                                    style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 12px', border: 'none', borderBottom: '1px solid #f1f5f9', background: isSelected ? '#eff6ff' : '#fff', cursor: 'pointer', textAlign: 'left' }}
                                >
                                    <div>
                                        <div style={{ fontSize: 12.5, fontWeight: 700, color: isSelected ? '#1d4ed8' : '#0f172a' }}>{g.label}</div>
                                        <div style={{ fontSize: 11, color: '#64748b' }}>{formatGroupRange(g)}</div>
                                    </div>
                                    <Tag color={g.expired > 0 ? 'red' : g.soon > 0 ? 'orange' : 'blue'} style={{ margin: 0, fontWeight: 700 }}>
                                        {g.count} {t('xe', 'dev')}
                                    </Tag>
                                </button>
                            );
                        })
                    )}
                </div>

                <div style={{ flex: '3 1 460px', border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'auto', maxHeight: 400 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                        <thead style={{ position: 'sticky', top: 0, background: '#f8fafc', zIndex: 1 }}>
                            <tr>
                                <th style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>{t('Biển số / IMEI', 'Plate / IMEI')}</th>
                                <th style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>{t('Tài xế', 'Driver')}</th>
                                <th style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>{t('Ngày hết hạn', 'Exp Date')}</th>
                                <th style={{ padding: '8px 10px', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>{t('Trạng thái', 'Status')}</th>
                                <th style={{ padding: '8px 10px', textAlign: 'center', borderBottom: '1px solid #e2e8f0' }}>{t('Xem', 'View')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedDevices.length === 0 ? (
                                <tr><td colSpan={5} style={{ padding: 28, textAlign: 'center', color: '#94a3b8' }}>{t('Không có thiết bị phù hợp', 'No matching devices')}</td></tr>
                            ) : (
                                paginatedDevices.map((d) => {
                                    const st = STATUS_STYLE[d.__expStatus] || STATUS_STYLE.active;
                                    return (
                                        <tr key={d._id || d.imei} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                            <td style={{ padding: '8px 10px' }}>
                                                <div style={{ fontWeight: 700, color: '#0f172a' }}>{d.license_plate || '—'}</div>
                                                <div style={{ fontSize: 11, color: '#64748b' }}>{d.imei}</div>
                                            </td>
                                            <td style={{ padding: '8px 10px', color: '#334155' }}>{d.driver || '—'}</td>
                                            <td style={{ padding: '8px 10px', fontWeight: 600 }}>{d.__expLabel}</td>
                                            <td style={{ padding: '8px 10px' }}>
                                                <Tag color={st.color} style={{ margin: 0 }}>{isEn ? st.en : st.vi}{d.__daysLeft > 0 ? ` (${d.__daysLeft}d)` : ''}</Tag>
                                            </td>
                                            <td style={{ padding: '8px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                                <a href={`/?imei=${encodeURIComponent(d.imei || '')}&deviceId=${encodeURIComponent(d._id || '')}`} style={{ color: '#1677ff', fontWeight: 600, fontSize: 11.5 }}>{t('Giám sát', 'Monitor')}</a>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                    {filteredDevices.length > 50 && (
                        <div style={{ padding: '8px 10px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end' }}>
                            <Pagination current={page} pageSize={50} total={filteredDevices.length} showSizeChanger={false} size="small" onChange={setPage} />
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
}
