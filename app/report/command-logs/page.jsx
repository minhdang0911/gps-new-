'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card, Input, Button, Table, Tag, Result } from 'antd';
import { SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import CustomDateRangePicker from '../../components/CustomDateRangePicker';
import { useAuthStore } from '../../stores/authStore';
import { usePermissionStore } from '../../stores/permissionStore';
import { useIsEn } from '../../hooks/useLang';

export default function CommandLogsReportPage() {
    const isEn = useIsEn();
    const { position, loaded } = usePermissionStore();
    const isAdmin = position === 'administrator';

    const [range, setRange] = useState([dayjs().startOf('day'), dayjs().endOf('day')]);
    const [search, setSearch] = useState('');
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(false);

    const fetchLogs = useCallback(async () => {
        if (!isAdmin) return;
        setLoading(true);
        try {
            const { accessToken, user } = useAuthStore.getState();
            const uid = user?._id || user?.id || '';
            const params = new URLSearchParams();
            if (range?.[0]) params.set('startDate', range[0].toISOString());
            if (range?.[1]) params.set('endDate', range[1].toISOString());
            if (search.trim()) params.set('search', search.trim());

            const res = await fetch(`/api/command-logs?${params.toString()}`, {
                headers: {
                    Authorization: `Bearer ${accessToken || ''}`,
                    'x-user-id': String(uid),
                },
            });
            const json = await res.json();
            setLogs(Array.isArray(json?.data) ? json.data : []);
        } catch {
            setLogs([]);
        } finally {
            setLoading(false);
        }
    }, [isAdmin, range, search]);

    useEffect(() => {
        if (loaded && isAdmin) {
            fetchLogs();
        }
    }, [loaded, isAdmin, fetchLogs]);

    if (loaded && !isAdmin) {
        return (
            <Result
                status="403"
                title="403 - Không có quyền truy cập"
                subTitle="Chỉ tài khoản Quản trị viên (Administrator) mới được xem nhật ký lệnh điều khiển."
            />
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Card size="small" title={isEn ? 'Control Command Logs (15-day TTL)' : 'Nhật ký lệnh điều khiển (Tự xoá sau 15 ngày)'}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                    <div style={{ width: 280 }}>
                        <CustomDateRangePicker
                            value={range}
                            onChange={(vals) => setRange(vals || [null, null])}
                            showTime
                            isEn={isEn}
                        />
                    </div>
                    <Input
                        allowClear
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onPressEnter={fetchLogs}
                        placeholder={isEn ? 'Search IMEI, plate, user, IP...' : 'Tìm IMEI, biển số, tài khoản, IP...'}
                        style={{ width: 250 }}
                    />
                    <Button type="primary" icon={<SearchOutlined />} onClick={fetchLogs} loading={loading}>
                        {isEn ? 'Search' : 'Tìm kiếm'}
                    </Button>
                    <Button icon={<ReloadOutlined />} onClick={fetchLogs} loading={loading}>
                        {isEn ? 'Refresh' : 'Làm mới'}
                    </Button>
                </div>
            </Card>

            <Card size="small">
                <Table
                    size="small"
                    loading={loading}
                    dataSource={logs}
                    rowKey={(r, i) => `${r.createdAt || ''}_${r.imei || ''}_${i}`}
                    pagination={{ pageSize: 15, showSizeChanger: true }}
                    scroll={{ x: 900 }}
                    columns={[
                        {
                            title: isEn ? 'Time' : 'Thời gian',
                            dataIndex: 'createdAt',
                            width: 155,
                            render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '--'),
                        },
                        { title: isEn ? 'User' : 'Tài khoản', dataIndex: 'username', width: 120 },
                        {
                            title: isEn ? 'Vehicle / IMEI' : 'Xe / IMEI',
                            width: 160,
                            render: (_, r) => (
                                <div>
                                    <div style={{ fontWeight: 600 }}>{r.licensePlate || r.imei}</div>
                                    <div style={{ fontSize: 11, color: '#64748b' }}>{r.imei}</div>
                                </div>
                            ),
                        },
                        {
                            title: isEn ? 'Action' : 'Hành động',
                            dataIndex: 'action',
                            width: 130,
                            render: (v) => <Tag color={String(v).includes('Mở') ? 'green' : 'orange'}>{v}</Tag>,
                        },
                        {
                            title: 'Topic / Payload',
                            width: 230,
                            render: (_, r) => (
                                <div style={{ fontSize: 11.5, fontFamily: 'monospace' }}>
                                    <div>{r.topic}</div>
                                    <div style={{ color: '#475569' }}>{JSON.stringify(r.payload)}</div>
                                </div>
                            ),
                        },
                        {
                            title: isEn ? 'Response' : 'Phản hồi',
                            width: 135,
                            render: (_, r) => (
                                <Tag color={r.status === 'failed' ? 'red' : 'blue'}>{r.response || r.status}</Tag>
                            ),
                        },
                        { title: 'IP', dataIndex: 'ip', width: 125 },
                    ]}
                />
            </Card>
        </div>
    );
}
