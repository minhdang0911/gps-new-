'use client';

import SmartReportTable from '../../components/report/SmartReportTable';

import React, { useMemo, useState, useCallback, useEffect } from 'react';
import { Card, Form, Input, Button, Row, Col, Table, Space, Typography, Select, Grid, Statistic, Divider } from 'antd';
import { SearchOutlined, ReloadOutlined, DownloadOutlined, SettingOutlined } from '@ant-design/icons';
import { usePathname } from 'next/navigation';

import { getTripReport } from '../../lib/api/report';
import { getUserList } from '../../lib/api/user';

import vi from '../../locales/vi.json';
import en from '../../locales/en.json';

import '../usage-session/usageSession.css';

import { buildImeiToLicensePlateMap, attachLicensePlate } from '../../util/deviceMap';

import ReportSortSelect from '../../components/report/ReportSortSelect';
import ColumnManagerModal from '../../components/report/ColumnManagerModal';
import { useReportColumns } from '../../hooks/useReportColumns';

import TimeRangePresetPicker from '../../components/common/TimeRangePresetPicker';

import ReportCompareModal from '../../components/report/ReportCompareModal';
import { buildTripReportInsight } from '../../features/tripReport/compare/tripReportCompareInsight';

import { useLangFromPath } from '../../features/usageSessionReport/locale';
import { LOCKED_KEYS, STORAGE_KEY } from '../../features/tripReport/constants';
import { buildAllColsMeta } from '../../features/tripReport/columns/buildAllColsMeta';
import { useTripReportDeviceMap } from '../../features/tripReport/hooks/useTripReportDeviceMap';
import { useTripReportDistributors } from '../../features/tripReport/hooks/useTripReportDistributors';
import { useTripReportData } from '../../features/tripReport/hooks/useTripReportData';
import { useTripReportExcel } from '../../features/tripReport/hooks/useTripReportExcel';

import ReportViewToggle from '../../components/chart/ReportViewToggle';
import ReportPanel from '../../components/chart/ReportPanel';

import { buildTripReportReportConfig } from '../../features/tripReport/reportConfig';

// ✅ NEW: auth store (để lấy role)
import { useAuthStore } from '../../stores/authStore';

const { useBreakpoint } = Grid;
const { Title, Text } = Typography;
const { Option } = Select;

const locales = { vi, en };

const TripReportPage = () => {
    const [form] = Form.useForm();

    const pathname = usePathname() || '/';
    const screens = useBreakpoint();
    const isMobile = !screens.lg;

    const { isEn } = useLangFromPath(pathname);

    // ✅ view mode
    const [viewMode, setViewMode] = useState('table');

    // ✅ reset key for time preset picker (force remount to reset preset UI)
    const [timePresetResetKey, setTimePresetResetKey] = useState(0);

    const rawLocale = isEn ? locales.en : locales.vi;

    const defaultT = {
        title: 'Báo cáo chuyến (Trip report)',
        subtitle: 'Tổng quan số chuyến, quãng đường, trạng thái thiết bị theo ngày',
        filter: {
            title: 'Bộ lọc',
            imei: 'IMEI',
            imeiPlaceholder: 'Nhập IMEI',
            licensePlate: 'Biển số',
            licensePlatePlaceholder: 'Nhập biển số',
            motorcycleId: 'Mã xe (Motorcycle ID)',
            motorcycleIdPlaceholder: 'Nhập mã xe',
            connectionStatus: 'Trạng thái kết nối',
            connectionStatusPlaceholder: 'Chọn trạng thái',
            movementStatus: 'Trạng thái di chuyển',
            movementStatusPlaceholder: 'Chọn trạng thái',
            lockStatus: 'Trạng thái khoá',
            lockStatusPlaceholder: 'Chọn trạng thái',
            timeRange: 'Khoảng thời gian',
            search: 'Tìm kiếm',
            reset: 'Làm mới',
        },
        table: {
            title: 'Danh sách trip report',
            showTotal: 'Tổng {total} bản ghi',
        },
    };

    const t = rawLocale.tripReport || defaultT;

    // ✅ distributors
    const { distributorMap, getDistributorLabel } = useTripReportDistributors({ getUserList });

    // ✅ device maps
    const { imeiToPlate, plateToImeis, loadingDeviceMap, refreshDeviceMap } = useTripReportDeviceMap({
        buildImeiToLicensePlateMap,
    });

    // ✅ data + FE filter/sort/pagination
    const {
        loading,
        filterValues,
        setFilterValues,
        sortMode,
        setSortMode,
        pagination,
        setPagination,
        totalRecords,
        tableData,
        processedData,
        fetchData,
        mutate,
    } = useTripReportData({
        form,
        getTripReport,
        isEn,
        t,
        imeiToPlate,
        plateToImeis,
        loadingDeviceMap,
        attachLicensePlate,
    });

    // ✅ excel
    const { exportExcel } = useTripReportExcel({ isEn, t, getDistributorLabel });

    // ===== Compare states =====
    const [compareOpen, setCompareOpen] = useState(false);
    const [selectedRowKeys, setSelectedRowKeys] = useState([]);
    const [selectedRows, setSelectedRows] = useState([]);

    const clearSelection = useCallback(() => {
        setSelectedRowKeys([]);
        setSelectedRows([]);
    }, []);

    const normStr = (v) => (typeof v === 'string' ? v.trim() : '');
    const normalizePlate = (s) =>
        (s || '').toString().trim().toUpperCase().replace(/\s+/g, '').replace(/[._]/g, '-').replace(/--+/g, '-');

    // ===== actions =====
    const onFinish = async () => {
        // ✅ ensure map mới trước khi map plate -> imei
        await refreshDeviceMap();

        const values = form.getFieldsValue();
        const imeiInput = normStr(values?.imei || '');
        const plateInput = normalizePlate(values?.license_plate || '');

        if (!imeiInput && plateInput) {
            const mappedImeis = plateToImeis?.get?.(plateInput) || [];
            if (mappedImeis.length > 0) {
                form.setFieldValue('imei', String(mappedImeis[0]));
            }
        }

        const newValues = form.getFieldsValue();
        setFilterValues(newValues);
        clearSelection();
        setPagination((p) => ({ ...p, current: 1 }));

        fetchData({ page: 1, filters: newValues, sortMode }, { force: true });
    };

    const onReset = async () => {
        form.resetFields();
        setSortMode('none');
        setPagination((p) => ({ ...p, current: 1 }));
        clearSelection();

        // ✅ reset preset UI (force remount)
        setTimePresetResetKey((k) => k + 1);

        const values = {};
        setFilterValues(values);

        await Promise.allSettled([
            refreshDeviceMap(),
            fetchData({ page: 1, filters: values, sortMode: 'none' }, { force: true }),
        ]);
    };

    const handleTableChange = (pager) => {
        setPagination((p) => ({
            ...p,
            current: pager.current,
            pageSize: pager.pageSize,
        }));
        clearSelection();
        fetchData({ page: pager.current, pageSize: pager.pageSize, filters: filterValues, sortMode }, { force: true });
    };

    useEffect(() => {
        console.log('UI pagination =', pagination);
    }, [pagination]);

    const rowSelection = useMemo(
        () => ({
            selectedRowKeys,
            onChange: (keys, rows) => {
                if (keys.length > 3) {
                    setSelectedRowKeys(keys.slice(0, 3));
                    setSelectedRows(rows.slice(0, 3));
                    return;
                }
                setSelectedRowKeys(keys);
                setSelectedRows(rows);
            },
        }),
        [selectedRowKeys],
    );

    // ===== Column manager =====
    const [colModalOpen, setColModalOpen] = useState(false);

    // ✅ lấy role từ store (ưu tiên), fallback localStorage
    const user = useAuthStore((s) => s.user);
    const role = useMemo(() => {
        const r1 = user?.position || user?.role;
        if (r1) return String(r1).toLowerCase();

        if (typeof window !== 'undefined') {
            return String(localStorage.getItem('role') || '').toLowerCase();
        }
        return '';
    }, [user]);

    // ✅ allColsMeta có filter cột distributor_id theo role
    const allColsMeta = useMemo(() => {
        return buildAllColsMeta({
            t,
            isEn,
            isMobile,
            distributorMap,
            getDistributorLabel,
            role, // ✅ NEW
        });
    }, [t, isEn, isMobile, distributorMap, getDistributorLabel, role]);

    const { columns, visibleOrder, setVisibleOrder, allColsForModal } = useReportColumns({
        storageKey: STORAGE_KEY,
        allColsMeta,
        lockedKeys: LOCKED_KEYS,
    });

    const colLabelMap = useMemo(() => {
        const m = new Map();
        (allColsForModal || []).forEach((c) => m.set(c.key, c.label));
        return m;
    }, [allColsForModal]);

    const reportConfig = useMemo(() => {
        return buildTripReportReportConfig({
            rows: processedData || [],
            isEn,
            t,
        });
    }, [processedData, isEn, t]);

    const totalKm = useMemo(() => {
        const toNum = (v) => {
            if (v == null) return null;
            if (typeof v === 'number') return Number.isFinite(v) ? v : null;

            // nếu BE trả string
            const s = String(v).trim().replace(/,/g, '');
            const n = Number(s);
            return Number.isFinite(n) ? n : null;
        };

        const MAX_KM = 100000;

        return (processedData || []).reduce((sum, r) => {
            const km = toNum(r?.mileageToday);

            // loại null/NaN
            if (km == null) return sum;

            // ✅ loại lỗi GPS: âm hoặc quá lớn
            if (km < 0) return sum;
            if (km > MAX_KM) return sum;

            return sum + km;
        }, 0);
    }, [processedData]);

    const totalTrips = useMemo(() => {
        const toNum = (v) => {
            if (v == null) return 0;
            const s = String(v).trim().replace(/,/g, '');
            const n = Number(s);
            return Number.isFinite(n) ? n : 0;
        };
        return (processedData || []).reduce((sum, r) => sum + toNum(r?.numberOfTrips), 0);
    }, [processedData]);

    return (
        <div className="usage-report-page">
            <div className="usage-report-header">
                <Title level={4} style={{ margin: 0 }}>
                    {t.title}
                </Title>
                <Text type="secondary">{t.subtitle}</Text>
            </div>

            <Row gutter={[16, 16]} className="usage-report-row">
                {/* FILTER */}
                <Col xs={24} lg={7}>
                    <Card className="usage-filter-card" title={t.filter.title} size="small">
                        <Form form={form} layout="vertical" onFinish={onFinish}>
                            <Form.Item label={t.filter.licensePlate} name="license_plate">
                                <Input placeholder={t.filter.licensePlatePlaceholder} allowClear />
                            </Form.Item>

                            <Form.Item label={t.filter.imei} name="imei">
                                <Input placeholder={t.filter.imeiPlaceholder} allowClear />
                            </Form.Item>

                            <Form.Item label={t.filter.motorcycleId} name="motorcycleId">
                                <Input placeholder={t.filter.motorcycleIdPlaceholder} allowClear />
                            </Form.Item>

                            <Form.Item label={t.filter.connectionStatus} name="connectionStatus">
                                <Select allowClear placeholder={t.filter.connectionStatusPlaceholder}>
                                    <Option value="online">Online</Option>
                                    <Option value="offline">Offline</Option>
                                </Select>
                            </Form.Item>

                            <Form.Item label={t.filter.movementStatus} name="movementStatus">
                                <Select allowClear placeholder={t.filter.movementStatusPlaceholder}>
                                    <Option value="RUNNING">RUNNING</Option>
                                    <Option value="STOP">STOP</Option>
                                </Select>
                            </Form.Item>

                            <Form.Item label={t.filter.lockStatus} name="lockStatus">
                                <Select allowClear placeholder={t.filter.lockStatusPlaceholder}>
                                    <Option value="LOCK">LOCK</Option>
                                    <Option value="UNLOCK">UNLOCK</Option>
                                </Select>
                            </Form.Item>

                            {/* ✅ preset + timeRange (reusable component) */}
                            <Form.Item label={t.filter.timeRange}>
                                <TimeRangePresetPicker
                                    key={timePresetResetKey}
                                    name="timeRange"
                                    locale={isEn ? 'en' : 'vi'}
                                    format="YYYY-MM-DD"
                                    showTime={false}
                                />
                            </Form.Item>

                            <Form.Item>
                                <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                                    <Button
                                        type="primary"
                                        htmlType="submit"
                                        icon={<SearchOutlined />}
                                        loading={loading}
                                    >
                                        {t.filter.search}
                                    </Button>
                                    <Button icon={<ReloadOutlined />} onClick={onReset} disabled={loading}>
                                        {t.filter.reset}
                                    </Button>
                                </Space>
                            </Form.Item>
                        </Form>
                    </Card>
                </Col>

                {/* TABLE / REPORT */}
                <Col xs={24} lg={17}>
                    <Card
                        className="usage-table-card"
                        size="small"
                        title={t.table.title}
                        extra={
                            <Space size="middle" wrap>
                                <ReportViewToggle value={viewMode} onChange={setViewMode} locale={isEn ? 'en' : 'vi'} />

                                <ReportSortSelect
                                    locale={isEn ? 'en' : 'vi'}
                                    value={sortMode}
                                    onChange={(v) => {
                                        setSortMode(v);
                                        clearSelection();
                                        setPagination((p) => ({ ...p, current: 1 }));
                                        fetchData({ page: 1, filters: filterValues, sortMode: v }, { force: true });
                                    }}
                                    disabled={viewMode !== 'table'}
                                    options={[
                                        { value: 'none', label: isEn ? 'Sort: Default' : 'Sắp xếp: Mặc định' },
                                        { value: 'newest', label: isEn ? 'Date: New → Old' : 'Ngày: Mới → Cũ' },
                                        { value: 'oldest', label: isEn ? 'Date: Old → New' : 'Ngày: Cũ → Mới' },
                                    ]}
                                />

                                <Button
                                    size="small"
                                    disabled={viewMode !== 'table' || selectedRows.length < 2}
                                    onClick={() => setCompareOpen(true)}
                                >
                                    {isEn ? `Compare (${selectedRows.length})` : `So sánh (${selectedRows.length})`}
                                </Button>

                                {selectedRows.length > 0 && viewMode === 'table' && (
                                    <Button size="small" onClick={clearSelection}>
                                        {isEn ? 'Clear selection' : 'Bỏ chọn'}
                                    </Button>
                                )}

                                <Button
                                    size="small"
                                    icon={<SettingOutlined />}
                                    onClick={() => setColModalOpen(true)}
                                    disabled={viewMode !== 'table'}
                                >
                                    {isEn ? 'Columns' : 'Cột'}
                                </Button>

                                <Button
                                    size="small"
                                    icon={<DownloadOutlined />}
                                    onClick={() => exportExcel(processedData)}
                                >
                                    {isEn ? 'Export Excel' : 'Xuất Excel'}
                                </Button>
                            </Space>
                        }
                    >
                        {viewMode === 'table' ? (
                            <>
                                <Row gutter={[12, 12]} style={{ marginBottom: 8 }}>
                                    <Col xs={12} sm="auto">
                                        <Statistic
                                            title={isEn ? 'Total distance (filtered)' : 'Tổng quãng đường'}
                                            value={totalKm}
                                            precision={2}
                                            suffix="km"
                                        />
                                    </Col>

                                    <Col xs={12} sm="auto">
                                        <Statistic
                                            title={isEn ? 'Total trips (filtered)' : 'Tổng số chuyến '}
                                            value={totalTrips}
                                        />
                                    </Col>
                                </Row>

                                <Divider style={{ margin: '8px 0' }} />

                                <SmartReportTable
                                    rowKey={(r) => r._id || `${r.imei}-${r.date}`}
                                    columns={columns}
                                    locale={{ emptyText: isEn ? 'No data' : 'Không tìm thấy dữ liệu' }}
                                    dataSource={tableData}
                                    loading={loading}
                                    rowSelection={rowSelection}
                                    pagination={{
                                        current: pagination.current,
                                        pageSize: pagination.pageSize,
                                        total: totalRecords,
                                        showSizeChanger: true,
                                        pageSizeOptions: ['10', '20', '50', '100', '200'],
                                        showQuickJumper: true,
                                        showTotal: (total) => t.table.showTotal.replace('{total}', String(total)),
                                    }}
                                    onChange={handleTableChange}
                                    scroll={{ x: 2350, y: 600 }}
                                />
                            </>
                        ) : (
                            <ReportPanel
                                title={isEn ? 'Report' : 'Báo cáo'}
                                kpis={reportConfig?.kpis || []}
                                charts={reportConfig?.charts || []}
                            />
                        )}
                    </Card>
                </Col>
            </Row>

            <ReportCompareModal
                open={compareOpen}
                onClose={() => setCompareOpen(false)}
                rows={selectedRows}
                uiColumns={columns}
                colLabelMap={colLabelMap}
                ctx={{ isEn, t }}
                buildInsight={buildTripReportInsight}
            />

            <ColumnManagerModal
                open={colModalOpen}
                onClose={() => setColModalOpen(false)}
                allCols={allColsForModal}
                visibleOrder={visibleOrder}
                setVisibleOrder={setVisibleOrder}
                lockedKeys={LOCKED_KEYS}
                texts={{
                    title: isEn ? 'Manage columns' : 'Quản lý cột',
                    searchPlaceholder: isEn ? 'Search column' : 'Tìm tên cột',
                    visibleTitle: isEn ? 'Visible columns' : 'Cột hiển thị',
                    hint: isEn
                        ? 'Drag to reorder. Uncheck or press X to hide.'
                        : 'Kéo thả để đổi vị trí. Bỏ tick hoặc bấm X để ẩn cột.',
                    apply: isEn ? 'Apply' : 'Áp dụng',
                    cancel: isEn ? 'Cancel' : 'Huỷ',
                    reset: isEn ? 'Reset' : 'Đặt lại',
                }}
            />
        </div>
    );
};

export default TripReportPage;
