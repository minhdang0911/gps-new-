'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Card, Input, Button, Table, Space, Typography, Row, Col, Popconfirm, FloatButton, Select } from 'antd';
import {
    SearchOutlined,
    PlusOutlined,
    EditOutlined,
    DeleteOutlined,
    EyeOutlined,
    DownloadOutlined,
    QuestionCircleOutlined,
    PlayCircleOutlined,
    ToolOutlined,
    ReloadOutlined,
} from '@ant-design/icons';

import CommandBarTrigger from '../../components/common/CommandBarTrigger';
import { formatExpirationBadge } from '../../monitor/util/monitorExpiration';

const { Title, Text } = Typography;

export default function DeviceListView({
    t,
    isEn,
    filters,
    setFilters,
    total,
    devices,
    devicesLoading,
    devicesValidating,
    currentPage,
    pageSize,
    setCurrentPage,
    setPageSize,
    canAddDevice,
    canEditDevice,
    canDeleteDevice,
    onOpenAdd,
    onOpenEdit,
    onDelete,
    onSelectDevice,
    onExportExcel,
    onOpenCommandBar,
    onStartTour,

    onActivateDevice,
    onMaintainDevice,
    activatingId,
    onRefresh,
}) {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        const mql = window.matchMedia('(max-width: 767.98px)');
        const apply = () => setIsMobile(mql.matches);
        apply();
        mql.addEventListener?.('change', apply);
        return () => mql.removeEventListener?.('change', apply);
    }, []);

    const columns = useMemo(() => {
        const fixedRight = isMobile ? undefined : 'right';

        return [
            { title: 'STT', width: 60, render: (_, __, index) => (currentPage - 1) * pageSize + index + 1 },
            {
                title: 'IMEI',
                dataIndex: 'imei',
                width: 170,
                sorter: (a, b) => (a.imei || '').localeCompare(b.imei || ''),
                render: (text, record) => (
                    <Button type="link" onClick={() => onSelectDevice(record)}>
                        {text}
                    </Button>
                ),
            },
            {
                title: t.deviceType,
                dataIndex: 'device_category_id',
                width: 200,
                sorter: (a, b) => (a.device_category_id?.name || '').localeCompare(b.device_category_id?.name || ''),
                render: (d) => d?.name || '-',
            },
            {
                title: t.expiryDate || (isEn ? 'Expiry date' : 'Ngày hết hạn'),
                dataIndex: 'date_exp',
                width: 210,
                sorter: (a, b) =>
                    (a.date_exp ? new Date(a.date_exp).getTime() : 0) -
                    (b.date_exp ? new Date(b.date_exp).getTime() : 0),
                render: (val) => {
                    const badge = formatExpirationBadge(val, isEn);
                    if (!badge) return '-';
                    return <span style={{ color: badge.color, fontWeight: 600 }}>{badge.text}</span>;
                },
            },
            {
                title: t.phone,
                dataIndex: 'phone_number',
                width: 140,
                sorter: (a, b) => (a.phone_number || '').localeCompare(b.phone_number || ''),
            },
            {
                title: t.plate,
                dataIndex: 'license_plate',
                width: 140,
                sorter: (a, b) => (a.license_plate || '').localeCompare(b.license_plate || ''),
            },
            {
                title: t.driver,
                dataIndex: 'driver',
                width: 160,
                sorter: (a, b) => (a.driver || '').localeCompare(b.driver || ''),
            },
            {
                title: t.vehicleLine,
                dataIndex: 'vehicle_category_id',
                width: 180,
                sorter: (a, b) => (a.vehicle_category_id?.name || '').localeCompare(b.vehicle_category_id?.name || ''),
                render: (v) => v?.name || '-',
            },
            {
                title: t.distributor,
                dataIndex: 'distributor_id',
                width: 170,
                sorter: (a, b) => (a.distributor_id?.username || '').localeCompare(b.distributor_id?.username || ''),
                render: (u) => u?.username || '-',
            },
            {
                title: t.createdDate,
                dataIndex: 'createdAt',
                width: 190,
                sorter: (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
                render: (v) => new Date(v).toLocaleString(isEn ? 'en-US' : 'vi-VN'),
            },
            {
                title: t.view,
                width: 70,
                fixed: fixedRight,
                render: (_, r) => <Button size="small" icon={<EyeOutlined />} onClick={() => onSelectDevice(r)} />,
            },
            {
                title: t.actions || (isEn ? 'Actions' : 'Thao tác'),
                key: 'actions',
                width: 420,
                fixed: fixedRight, // ✅ desktop only
                render: (_, r) => {
                    const isActivating = activatingId === r._id;

                    return (
                        <Space size={8} wrap={false} style={{ whiteSpace: 'nowrap' }}>
                            <Button
                                size="small"
                                type="primary"
                                icon={<PlayCircleOutlined />}
                                loading={isActivating}
                                onClick={() => onActivateDevice?.(r)}
                            >
                                {isEn ? 'Activate' : 'Kích hoạt'}
                            </Button>

                            <Button size="small" icon={<ToolOutlined />} onClick={() => onMaintainDevice?.(r)}>
                                {isEn ? 'Maintenance' : 'Bảo dưỡng'}
                            </Button>

                            {canEditDevice && (
                                <Button size="small" icon={<EditOutlined />} onClick={() => onOpenEdit(r)}>
                                    {t.edit}
                                </Button>
                            )}

                            {canDeleteDevice && (
                                <Popconfirm
                                    title={t.deleteConfirm}
                                    description={isEn ? 'Are you sure you want to delete?' : 'Bạn chắc chắn muốn xoá?'}
                                    okText={isEn ? 'Delete' : 'Xoá'}
                                    cancelText={isEn ? 'Cancel' : 'Huỷ'}
                                    okButtonProps={{ danger: true }}
                                    onConfirm={() => onDelete(r)}
                                >
                                    <Button danger size="small" icon={<DeleteOutlined />}>
                                        {t.delete}
                                    </Button>
                                </Popconfirm>
                            )}
                        </Space>
                    );
                },
            },
        ];
    }, [
        isMobile,
        t,
        isEn,
        currentPage,
        pageSize,
        canEditDevice,
        canDeleteDevice,
        onOpenEdit,
        onDelete,
        onSelectDevice,
        onActivateDevice,
        onMaintainDevice,
        activatingId,
    ]);

    return (
        <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
            <Row justify="end" align="middle">
                {/* <Col>
                    <Title level={4}>{t.title}</Title>

                    <div style={{ marginTop: 10 }} data-tour="cmdk">
                        <CommandBarTrigger
                            placeholder={isEn ? 'Search devices…' : 'Tìm thiết bị…'}
                            onOpen={onOpenCommandBar}
                            width={380}
                        />
                    </div>

                    <div style={{ marginTop: 6 }}>
                        <Text type="secondary">{isEn ? 'or press Ctrl+K' : 'hoặc bấm Ctrl+K'}</Text>
                    </div>
                </Col> */}

                <Col>
                    <Space>
                        {onRefresh && (
                            <Button icon={<ReloadOutlined />} onClick={onRefresh}>
                                {isEn ? 'Refresh' : 'Làm mới'}
                            </Button>
                        )}

                        <Button icon={<DownloadOutlined />} onClick={onExportExcel}>
                            {t.exportExcel}
                        </Button>

                        {canAddDevice && (
                            <Button data-tour="addBtn" type="primary" icon={<PlusOutlined />} onClick={onOpenAdd}>
                                {t.addDevice}
                            </Button>
                        )}
                    </Space>
                </Col>
            </Row>

            <Card data-tour="filters">
                <Row gutter={[12, 12]}>
                    <Col xs={24} sm={12} md={4}>
                        <Input
                            placeholder={t.filters.phone}
                            value={filters.phone_number}
                            onChange={(e) => setFilters((f) => ({ ...f, phone_number: e.target.value }))}
                        />
                    </Col>
                    <Col xs={24} sm={12} md={4}>
                        <Input
                            placeholder={t.filters.plate}
                            value={filters.license_plate}
                            onChange={(e) => setFilters((f) => ({ ...f, license_plate: e.target.value }))}
                        />
                    </Col>
                    <Col xs={24} sm={12} md={5}>
                        <Input
                            placeholder={t.filters.imei}
                            value={filters.imei}
                            onChange={(e) => setFilters((f) => ({ ...f, imei: e.target.value }))}
                        />
                    </Col>
                    <Col xs={24} sm={12} md={5}>
                        <Input
                            placeholder={t.filters.driver}
                            value={filters.driver}
                            onChange={(e) => setFilters((f) => ({ ...f, driver: e.target.value }))}
                        />
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                        <Select
                            style={{ width: '100%' }}
                            value={filters.expFilter || 'all'}
                            aria-label={isEn ? 'Service term filter' : 'Lọc thời hạn dịch vụ'}
                            labelRender={({ label }) => (
                                <span>
                                    <span style={{ color: '#64748b' }}>
                                        {isEn ? 'Service term: ' : 'Thời hạn: '}
                                    </span>
                                    {label}
                                </span>
                            )}
                            onChange={(val) => {
                                setFilters((f) => ({ ...f, expFilter: val }));
                                setCurrentPage(1);
                            }}
                            options={[
                                { value: 'all', label: isEn ? 'All' : 'Tất cả' },
                                { value: 'active', label: isEn ? 'Active (> 30 days)' : 'Còn hiệu lực (> 30 ngày)' },
                                { value: 'soon', label: isEn ? 'Expiring soon (≤ 30 days)' : 'Sắp hết hạn (≤ 30 ngày)' },
                                { value: 'expired', label: isEn ? 'Expired' : 'Đã hết hạn' },
                            ]}
                        />
                    </Col>
                </Row>

                <Row justify="end" style={{ marginTop: 12 }}>
                    <Button
                        data-tour="searchBtn"
                        type="primary"
                        icon={<SearchOutlined />}
                        onClick={() => setCurrentPage(1)}
                    >
                        {t.search}
                    </Button>
                </Row>
            </Card>

            <Card>
                <Text strong>
                    {t.deviceList} ({total || (devices || []).length})
                </Text>

                <div data-tour="table" style={{ marginTop: 12 }}>
                    {/* ✅ Mobile touch scroll ngang mượt */}
                    <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                        <Table
                            dataSource={devices}
                            columns={columns}
                            rowKey="_id"
                            loading={devicesLoading && (!devices || devices.length === 0)}
                            pagination={{
                                current: currentPage,
                                pageSize,
                                total,
                                showSizeChanger: true,
                                pageSizeOptions: ['10', '20', '50', '100', '200'],
                                onChange: (page, size) => {
                                    setCurrentPage(page);
                                    setPageSize(size || pageSize);
                                },
                            }}
                            // ✅ desktop: fixed works, mobile: no fixed but still scroll
                            scroll={{
                                x: 1750,
                            }}
                        />
                    </div>
                </div>
            </Card>

            <FloatButton
                icon={<QuestionCircleOutlined />}
                tooltip={isEn ? 'Guide' : 'Hướng dẫn'}
                onClick={onStartTour}
            />
        </Space>
    );
}
