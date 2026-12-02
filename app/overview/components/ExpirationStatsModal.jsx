'use client';

import React, { useMemo, useState } from 'react';
import { Button, DatePicker, Input, Modal, Pagination, Tag } from 'antd';
import dayjs from 'dayjs';
import { formatDateKeyVN, summarizeExpirations, toLocalDateKey } from '../util/expirationStats';

const STATUS_STYLE = {
    expired: { color: 'red', vi: 'Đã hết hạn', en: 'Expired' },
    soon: { color: 'orange', vi: 'Sắp hết hạn', en: 'Expiring soon' },
    active: { color: 'green', vi: 'Còn hạn', en: 'Active' },
};

export default function ExpirationStatsModal({ open, onClose, devices = [], onFilterMap, isEn }) {
    const t = (vi, en) => (isEn ? en : vi);
    const [selectedDateKey, setSelectedDateKey] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchText, setSearchText] = useState('');
    const [page, setPage] = useState(1);

    const summary = useMemo(() => summarizeExpirations(devices), [devices]);

    const selectedDateCount = useMemo(() => {
        if (!selectedDateKey) return 0;
        const found = summary.dateGroups.find((g) => g.dateKey === selectedDateKey);
        return found ? found.count : 0;
    }, [summary.dateGroups, selectedDateKey]);

    const filteredDevices = useMemo(() => {
        const kw = searchText.trim().toLowerCase();
        return summary.devicesWithExp
            .filter((d) => {
                if (selectedDateKey && d.__expDateKey !== selectedDateKey) return false;
                if (statusFilter !== 'all' && d.__expStatus !== statusFilter) return false;
                if (!kw) return true;
                return (
                    (d.imei || '').toLowerCase().includes(kw) ||
                    (d.license_plate || '').toLowerCase().includes(kw) ||
                    (d.driver || '').toLowerCase().includes(kw)
                );
            })
            .sort((a, b) => a.__expDateKey.localeCompare(b.__expDateKey));
    }, [summary.devicesWithExp, selectedDateKey, statusFilter, searchText]);

    const datePickerValue = selectedDateKey ? dayjs(selectedDateKey, 'YYYY-MM-DD') : null;

    const handleDatePick = (val) => {
        setSelectedDateKey(val ? toLocalDateKey(val.toDate()) : '');
        setPage(1);
    };

    const paginatedDevices = useMemo(() => {
        const start = (page - 1) * 50;
        return filteredDevices.slice(start, start + 50);
    }, [filteredDevices, page]);

    const pillStyle = (active, color) => ({
        padding: '6px 12px',
        borderRadius: 8,
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
        border: `1px solid ${active ? color : '#e2e8f0'}`,
        background: active ? `${color}15` : '#f8fafc',
        color: active ? color : '#475569',
    });

    return (
        <Modal
            open={open}
            onCancel={onClose}
            footer={null}
            width={920}
            title={t('Thống kê thiết bị hết hạn theo ngày', 'Device Expiration Statistics by Date')}
            destroyOnClose={false}
        >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <button type="button" onClick={() => { setStatusFilter('all'); setPage(1); }} style={pillStyle(statusFilter === 'all', '#1d4ed8')}>
                    {t('Tất cả', 'All')}: {summary.total}
                </button>
                <button type="button" onClick={() => { setStatusFilter('expired'); setPage(1); }} style={pillStyle(statusFilter === 'expired', '#dc2626')}>
                    {t('Đã hết hạn', 'Expired')}: {summary.expiredCount}
                </button>
                <button type="button" onClick={() => { setStatusFilter('soon'); setPage(1); }} style={pillStyle(statusFilter === 'soon', '#d97706')}>
                    {t('Sắp hết hạn (<=30 ngày)', 'Expiring <=30d')}: {summary.soonCount}
                </button>
                <button type="button" onClick={() => { setStatusFilter('active'); setPage(1); }} style={pillStyle(statusFilter === 'active', '#16a34a')}>
                    {t('Còn hạn (>30 ngày)', 'Active >30d')}: {summary.activeCount}
                </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 12 }}>
                <DatePicker
                    value={datePickerValue}
                    onChange={handleDatePick}
                    format="DD/MM/YYYY"
                    allowClear
                    getPopupContainer={(trigger) => trigger.parentElement}
                    placeholder={t('Chọn ngày (vd: 02/02/2026)', 'Pick date (e.g. 02/02/2026)')}
                    style={{ width: 220 }}
                />
                <Input
                    value={searchText}
                    onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
                    allowClear
                    placeholder={t('Tìm theo IMEI / biển số / tài xế...', 'Search IMEI / plate / driver...')}
                    style={{ width: 260 }}
                />
                {selectedDateKey && (
                    <div
                        style={{
                            padding: '5px 12px',
                            borderRadius: 8,
                            background: selectedDateCount > 0 ? '#fffbeb' : '#f8fafc',
                            border: `1px solid ${selectedDateCount > 0 ? '#fde68a' : '#e2e8f0'}`,
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: '#0f172a',
                        }}
                    >
                        {t(
                            `Ngày ${formatDateKeyVN(selectedDateKey)} có ${selectedDateCount} thiết bị hết hạn`,
                            `${formatDateKeyVN(selectedDateKey)}: ${selectedDateCount} device(s) expiring`
                        )}
                    </div>
                )}
                {onFilterMap && filteredDevices.length > 0 && (
                    <Button
                        type="primary"
                        size="small"
                        onClick={() => onFilterMap({ dateKey: selectedDateKey, status: statusFilter })}
                        style={{ marginLeft: 'auto' }}
                    >
                        {t(`Lọc ${filteredDevices.length} xe trên bản đồ`, `Show ${filteredDevices.length} on map`)}
                    </Button>
                )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ flex: '1 1 240px', maxHeight: 400, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
                    <div style={{ padding: '8px 12px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', fontSize: 12, fontWeight: 700, color: '#334155' }}>
                        {t('Thống kê theo ngày', 'Grouped by Date')} ({summary.dateGroups.length})
                    </div>
                    {summary.dateGroups.length === 0 ? (
                        <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 12 }}>
                            {t('Chưa có dữ liệu hạn sử dụng', 'No expiration records')}
                        </div>
                    ) : (
                        summary.dateGroups.map((g) => {
                            const isSelected = selectedDateKey === g.dateKey;
                            return (
                                <button
                                    key={g.dateKey}
                                    type="button"
                                    onClick={() => { setSelectedDateKey(isSelected ? '' : g.dateKey); setPage(1); }}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        padding: '9px 12px',
                                        border: 'none',
                                        borderBottom: '1px solid #f1f5f9',
                                        background: isSelected ? '#eff6ff' : '#fff',
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                    }}
                                >
                                    <div>
                                        <div style={{ fontSize: 12.5, fontWeight: 700, color: isSelected ? '#1d4ed8' : '#0f172a' }}>
                                            {g.label}
                                        </div>
                                        <div style={{ fontSize: 11, color: '#64748b' }}>
                                            {g.daysLeft <= 0
                                                ? t('Đã quá hạn', 'Overdue')
                                                : t(`Còn ${g.daysLeft} ngày`, `${g.daysLeft}d left`)}
                                        </div>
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
                            {filteredDevices.length === 0 ? (
                                <tr>
                                    <td colSpan={5} style={{ padding: 28, textAlign: 'center', color: '#94a3b8' }}>
                                        {t('Không có thiết bị phù hợp', 'No matching devices')}
                                    </td>
                                </tr>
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
                                                <Tag color={st.color} style={{ margin: 0 }}>
                                                    {isEn ? st.en : st.vi}
                                                    {d.__daysLeft > 0 ? ` (${d.__daysLeft}d)` : ''}
                                                </Tag>
                                            </td>
                                            <td style={{ padding: '8px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                                <a
                                                    href={`/?imei=${encodeURIComponent(d.imei || '')}&deviceId=${encodeURIComponent(d._id || '')}`}
                                                    style={{ color: '#1677ff', fontWeight: 600, fontSize: 11.5 }}
                                                >
                                                    {t('Giám sát', 'Monitor')}
                                                </a>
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
