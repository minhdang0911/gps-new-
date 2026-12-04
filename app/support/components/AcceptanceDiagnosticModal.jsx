'use client';

import React from 'react';
import { Modal, Spin, Alert, Descriptions, Typography, Tag, Space, Button } from 'antd';
import { formatDateTime, safeVal as safe } from '../util/acceptanceHelpers';

const { Title, Text } = Typography;

const passFailTag = (ok, lang) => {
    if (ok === null || ok === undefined) return <Tag>--</Tag>;
    const passText = lang === 'vi' ? 'ĐẠT' : 'PASS';
    const failText = lang === 'vi' ? 'KHÔNG ĐẠT' : 'FAIL';
    return <Tag color={ok ? 'green' : 'red'}>{ok ? passText : failText}</Tag>;
};

const formatMinutesToHm = (totalMinutes, lang = 'vi') => {
    if (totalMinutes === null || totalMinutes === undefined) return '--';
    const m = Math.max(0, Math.floor(Number(totalMinutes)));
    const h = Math.floor(m / 60);
    const r = m % 60;
    if (lang === 'en') return h > 0 ? `${h}h ${r}m` : `${r}m`;
    return h > 0 ? `${h} giờ ${r} phút` : `${r} phút`;
};

export default function AcceptanceDiagnosticModal({
    open,
    onClose,
    loading,
    diagErr,
    diagData,
    checks,
    acceptanceData,
    captureRef,
    lang,
    tr,
    onRefresh,
    onExportScreenshot,
    onExportPdf,
    exportingPdf,
}) {
    return (
        <Modal open={open} onCancel={onClose} footer={null} width={920} title={tr('diagModalTitle')}>
            {loading ? (
                <div style={{ padding: 24, textAlign: 'center' }}>
                    <Spin />
                </div>
            ) : diagErr ? (
                <Alert type="error" message={diagErr} showIcon />
            ) : !diagData ? (
                <Alert type="info" message={tr('diagEmpty')} showIcon />
            ) : (
                <div ref={captureRef}>
                    <Descriptions bordered size="small" column={2} style={{ marginBottom: 12 }}>
                        <Descriptions.Item label={tr('imeiLabel')}>{diagData.imei}</Descriptions.Item>
                        <Descriptions.Item label={tr('deviceIdLabel')}>{safe(diagData.device?._id)}</Descriptions.Item>
                        <Descriptions.Item label={tr('plateLabel')}>{safe(diagData.device?.license_plate)}</Descriptions.Item>
                        <Descriptions.Item label={tr('vehicleTypeLabel')}>{safe(diagData.device?.vehicle_category_id?.name)}</Descriptions.Item>
                        <Descriptions.Item label={tr('deviceNameLabel')}>{safe(diagData.device?.device_category_id?.name)}</Descriptions.Item>
                        <Descriptions.Item label={tr('acc')}>{diagData.lastCruise ? safe(diagData.lastCruise?.acc) : '--'}</Descriptions.Item>
                    </Descriptions>

                    <Title level={5} style={{ marginTop: 0 }}>{tr('criteriaTitle')}</Title>

                    <Descriptions bordered size="small" column={2} style={{ marginBottom: 12 }}>
                        <Descriptions.Item label={tr('foundDevice')}>{passFailTag(!!checks?.deviceFound, lang)}</Descriptions.Item>
                        <Descriptions.Item label={tr('online')}>
                            {passFailTag(checks?.onlineOk, lang)}{' '}
                            <Text type="secondary">
                                {checks?.lastCruiseAgeMin !== null ? `(${formatMinutesToHm(checks?.lastCruiseAgeMin, lang)})` : ''}
                            </Text>
                        </Descriptions.Item>
                        <Descriptions.Item label={tr('gpsHasCoord')}>{passFailTag(checks?.gpsOk, lang)}</Descriptions.Item>
                        <Descriptions.Item label={tr('batteryUpdated')}>
                            {diagData.battery
                                ? `${formatDateTime(diagData.battery?.updatedAt || diagData.battery?.time)}${
                                      checks?.batteryAgeMin !== null ? ` (${formatMinutesToHm(checks?.batteryAgeMin, lang)})` : ''
                                  }`
                                : '--'}
                        </Descriptions.Item>
                        <Descriptions.Item label={tr('batteryVoltage')}>
                            {acceptanceData?.voltage != null ? (
                                <>{passFailTag(checks?.voltOk, lang)} {acceptanceData.voltage} V</>
                            ) : '--'}
                        </Descriptions.Item>
                        <Descriptions.Item label={tr('soc')}>
                            {acceptanceData?.soc != null ? (
                                <>{passFailTag(checks?.socOk, lang)} {acceptanceData.soc} %</>
                            ) : '--'}
                        </Descriptions.Item>
                        <Descriptions.Item label={tr('batteryStatus')}>{acceptanceData?.batteryStatus || '--'}</Descriptions.Item>
                        <Descriptions.Item label={tr('lastCruiseLatLon')}>
                            {acceptanceData?.lat !== undefined && acceptanceData?.lon !== undefined
                                ? `${acceptanceData.lat} / ${acceptanceData.lon}`
                                : '--'}
                        </Descriptions.Item>
                        <Descriptions.Item label={tr('firmware')}>{acceptanceData?.firmware || '--'}</Descriptions.Item>
                    </Descriptions>

                    <Space wrap>
                        <Button onClick={() => onRefresh(diagData.imei)}>{tr('refreshBtn')}</Button>
                        <Button onClick={onExportScreenshot}>{tr('screenshotBtn')}</Button>
                        <Button type="primary" onClick={onExportPdf} loading={exportingPdf} disabled={!diagData}>
                            {lang === 'en' ? 'Export Acceptance PDF' : 'Xuất PDF nghiệm thu'}
                        </Button>
                        <Button onClick={onClose}>{tr('closeBtn')}</Button>
                    </Space>
                </div>
            )}
        </Modal>
    );
}
