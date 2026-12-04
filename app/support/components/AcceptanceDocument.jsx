'use client';

import React from 'react';
import { Typography, Divider, Alert, Checkbox } from 'antd';
import styles from '../SupportPage.module.css';
import { formatDateTime, lineValue } from '../util/acceptanceHelpers';

const { Title, Paragraph, Text } = Typography;

const passFailText = (ok, lang) => {
    if (ok === null || ok === undefined) return '--';
    if (lang === 'en') return ok ? 'PASS' : 'FAIL';
    return ok ? 'ĐẠT' : 'KHÔNG ĐẠT';
};

function AcceptanceCheckItem({ id, checkedMap, onToggleCheck, children }) {
    return (
        <li style={{ listStyle: 'none' }}>
            <Checkbox checked={Boolean(checkedMap?.[id])} onChange={() => onToggleCheck?.(id)}>
                {children}
            </Checkbox>
        </li>
    );
}

export default function AcceptanceDocument({
    tr,
    lang,
    formatToday,
    acceptanceData,
    diagData,
    checks,
    checkedMap = {},
    onToggleCheck,
    technicianName,
    simNumber,
    installPosition,
    noteText,
    evidenceText,
    logoSrc,
}) {
    const renderSection = (title, content) => (
        <>
            <Title level={4}>{title}</Title>
            {content}
            <Divider />
        </>
    );

    const dRows = [
        { key: 'd_speed', title: 'd_speed', sample: 'd_speed_sample', check: 'd_speed_check', val: acceptanceData?.speed != null ? `(${acceptanceData.speed} km/h)` : '' },
        { key: 'd_odo', title: 'd_odo', sample: 'd_odo_sample', check: 'd_odo_check', val: acceptanceData?.odo != null ? `(${acceptanceData.odo} km)` : '' },
        { key: 'd_volt', title: 'd_volt', sample: 'd_volt_sample', check: 'd_volt_check', val: acceptanceData?.voltage != null ? `(${acceptanceData.voltage} V)` : '' },
        { key: 'd_current', title: 'd_current', sample: 'd_current_sample', check: 'd_current_check', val: acceptanceData?.current != null ? `(${acceptanceData.current} A)` : '' },
        { key: 'd_status', title: 'd_status', sample: 'd_status_sample', check: 'd_status_check', val: acceptanceData?.batteryStatus ? `(${acceptanceData.batteryStatus})` : '' },
        { key: 'd_soc', title: 'd_soc', sample: 'd_soc_sample', check: 'd_soc_check', val: acceptanceData?.soc != null ? `(${acceptanceData.soc}%)` : '' },
        { key: 'd_soh', title: 'd_soh', sample: 'd_soh_sample', check: 'd_soh_check', val: acceptanceData?.soh != null ? `(${acceptanceData.soh}%)` : '' },
        { key: 'd_cycle', title: 'd_cycle', sample: 'd_cycle_sample', check: 'd_cycle_check', val: acceptanceData?.cycle != null ? `(${acceptanceData.cycle})` : '' },
        { key: 'd_temp', title: 'd_temp', sample: 'd_temp_sample', check: 'd_temp_check', val: acceptanceData?.temperature != null ? `(${acceptanceData.temperature} °C)` : '' },
    ];

    return (
        <div>
            <div className={styles.acceptanceHeader}>
                <img src={logoSrc} alt="IKY-GPS Logo" className={styles.acceptanceLogo} />
                <div>
                    <Title level={3} className={styles.acceptanceTitle}>{tr('title')}</Title>
                    <Text type="secondary">{formatToday(lang)}</Text>
                </div>
            </div>

            <Divider />

            {renderSection(
                tr('safetyTitle'),
                <ul className={styles.supportList}>
                    <li>{tr('safety1')}</li>
                    <li>{tr('safety2')}</li>
                </ul>,
            )}

            {renderSection(
                tr('deviceInfoTitle'),
                <ul className={styles.supportList}>
                    <li>{tr('imei')}: {lineValue(acceptanceData?.imei)}</li>
                    <li>{tr('sim')}: {lineValue(simNumber)}</li>
                    <li>{tr('tech')}: {lineValue(technicianName)}</li>
                    <li>{tr('customer')}: {lineValue(acceptanceData?.customer)}</li>
                    <li>{tr('installTime')}: {lineValue(acceptanceData?.installTime)}</li>
                    <li>{tr('installPos')}: {lineValue(installPosition)}</li>
                    <li>{tr('plateLabel')}: {lineValue(acceptanceData?.plate)}</li>
                    <li>{tr('vehicleTypeLabel')}: {lineValue(acceptanceData?.vehicle)}</li>
                    <li>{tr('deviceNameLabel')}: {lineValue(acceptanceData?.deviceName)}</li>
                </ul>,
            )}

            {renderSection(
                tr('aTitle'),
                <ul className={styles.checkList} style={{ paddingLeft: 0 }}>
                    {['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((k) => (
                        <AcceptanceCheckItem key={k} id={k} checkedMap={checkedMap} onToggleCheck={onToggleCheck}>{tr(k)}</AcceptanceCheckItem>
                    ))}
                </ul>,
            )}

            {renderSection(
                tr('bTitle'),
                <>
                    <Paragraph>{tr('bP1')}</Paragraph>
                    <Paragraph>{tr('bP2')} <b>GSM</b> ______ <b>GPS</b> ______</Paragraph>
                    <Title level={5}>{tr('ledMeaningTitle')}</Title>
                    <Paragraph><b>{tr('gsmTitle')}:</b></Paragraph>
                    <ul className={styles.supportList}>
                        <li>{tr('gsmOff')}</li>
                        <li>{tr('gsmOn')}</li>
                        <li>{tr('gsmBlink')}</li>
                    </ul>
                    <Paragraph><b>{tr('gpsTitle')}:</b></Paragraph>
                    <ul className={styles.supportList}>
                        <li>{tr('gpsOff')}</li>
                        <li>{tr('gpsOn')}</li>
                        <li>{tr('gpsBlink')}</li>
                    </ul>
                    <ul className={styles.checkList} style={{ paddingLeft: 0 }}>
                        <AcceptanceCheckItem id="bCheck" checkedMap={checkedMap} onToggleCheck={onToggleCheck}>{tr('bCheck')}</AcceptanceCheckItem>
                    </ul>
                </>,
            )}

            {renderSection(
                tr('cTitle'),
                <>
                    <ul className={styles.checkList} style={{ paddingLeft: 0 }}>
                        {['c1', 'c2', 'c3'].map((k) => (
                            <AcceptanceCheckItem key={k} id={k} checkedMap={checkedMap} onToggleCheck={onToggleCheck}>{tr(k)}</AcceptanceCheckItem>
                        ))}
                    </ul>
                    <Title level={5}>{tr('importantVehicleTitle')}</Title>
                    <Paragraph>{tr('importantVehicleP')}</Paragraph>
                </>,
            )}

            {renderSection(
                tr('dTitle'),
                <div style={{ marginBottom: 12 }}>
                    {dRows.map((row) => (
                        <React.Fragment key={row.key}>
                            <Paragraph>
                                <b>{tr(row.title)}</b><br />
                                <Text type="secondary">- {tr(row.sample)}</Text>
                            </Paragraph>
                            <ul className={styles.checkList} style={{ paddingLeft: 0 }}>
                                <AcceptanceCheckItem id={row.key} checkedMap={checkedMap} onToggleCheck={onToggleCheck}>
                                    {tr(row.check)} {row.val ? <Text type="secondary">{row.val}</Text> : null}
                                </AcceptanceCheckItem>
                            </ul>
                        </React.Fragment>
                    ))}
                </div>,
            )}

            {renderSection(
                tr('eTitle'),
                <ol className={styles.supportList}>
                    {['e1', 'e2', 'e3', 'e4', 'e5'].map((k) => <li key={k}>{tr(k)}</li>)}
                </ol>,
            )}

            {renderSection(
                tr('fTitle'),
                <ul className={styles.supportList}>
                    {['f1', 'f2', 'f3', 'f4', 'f5'].map((k) => <li key={k}>{tr(k)}</li>)}
                </ul>,
            )}

            {renderSection(
                tr('gTitle'),
                <>
                    <Alert message={tr('gNote')} type="warning" showIcon style={{ marginBottom: 12 }} />
                    <ul className={styles.checkList} style={{ paddingLeft: 0 }}>
                        {['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9', 'g10', 'g11', 'g12', 'g13'].map((k) => (
                            <AcceptanceCheckItem key={k} id={k} checkedMap={checkedMap} onToggleCheck={onToggleCheck}>{tr(k)}</AcceptanceCheckItem>
                        ))}
                    </ul>
                </>,
            )}

            {renderSection(
                tr('criteriaTitle'),
                <ul className={styles.supportList}>
                    <li>{tr('foundDevice')}: {passFailText(!!checks?.deviceFound, lang)}</li>
                    <li>
                        {tr('online')}:{' '}
                        {checks?.onlineOk === null
                            ? '--'
                            : `${passFailText(checks?.onlineOk, lang)}${checks?.lastCruiseAgeMin !== null ? (lang === 'en' ? ` (${checks?.lastCruiseAgeMin} min)` : ` (${checks?.lastCruiseAgeMin} phút)`) : ''}`}
                    </li>
                    <li>{tr('gpsHasCoord')}: {passFailText(checks?.gpsOk, lang)}</li>
                    <li>{tr('batteryUpdated')}: {lineValue(formatDateTime(diagData?.battery?.updatedAt || diagData?.battery?.time), '--')}</li>
                    <li>{tr('batteryVoltage')}: {lineValue(acceptanceData?.voltage, '--')} V</li>
                    <li>{tr('soc')}: {lineValue(acceptanceData?.soc, '--')} %</li>
                    <li>{tr('batteryStatus')}: {lineValue(acceptanceData?.batteryStatus, '--')}</li>
                    <li>{tr('lastCruiseLatLon')}: {acceptanceData?.lat !== undefined && acceptanceData?.lon !== undefined ? `${acceptanceData.lat} / ${acceptanceData.lon}` : '____________________'}</li>
                    <li>{tr('firmware')}: {lineValue(acceptanceData?.firmware)}</li>
                    <li>Odo: {lineValue(acceptanceData?.odo)}</li>
                    <li>Speed: {lineValue(acceptanceData?.speed)}</li>
                    <li>Current: {lineValue(acceptanceData?.current)}</li>
                    <li>SOH: {lineValue(acceptanceData?.soh)}</li>
                    <li>Cycle: {lineValue(acceptanceData?.cycle)}</li>
                    <li>Temperature: {lineValue(acceptanceData?.temperature)} °C</li>
                </ul>,
            )}

            {renderSection(
                tr('hTitle'),
                <>
                    <ul className={styles.supportList}>
                        <li><b>{tr('h1')}</b> {lineValue(noteText, '___________________________________________________________')}</li>
                        <li><b>{tr('h2')}</b> {lineValue(evidenceText, '_____________________________________________')}</li>
                    </ul>
                    <Paragraph><Text type="secondary">{tr('hFooter')}</Text></Paragraph>
                </>,
            )}
        </div>
    );
}
