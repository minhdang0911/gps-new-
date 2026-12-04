'use client';

import React from 'react';
import { formatDateTime, lineValue } from '../util/acceptanceHelpers';
import { pdfStyles, PdfCheckbox, StatusBadge } from './AcceptancePdfPrimitives';

const boxStyle = pdfStyles.box;
const secTitleStyle = pdfStyles.secTitle;
const tdLabelStyle = pdfStyles.tdLabel;
const tdValStyle = pdfStyles.tdVal;

export default function AcceptancePdfTemplate({
    tr,
    lang,
    formatToday,
    acceptanceData,
    diagData,
    checks,
    checkedMap = {},
    technicianName,
    simNumber,
    installPosition,
    noteText,
    evidenceText,
    logoSrc,
}) {
    const isEn = lang === 'en';
    const dRows = [
        { key: 'd_speed', label: tr('d_speed'), val: acceptanceData?.speed != null ? `${acceptanceData.speed} km/h` : '--', ref: tr('d_speed_sample') },
        { key: 'd_odo', label: tr('d_odo'), val: acceptanceData?.odo != null ? `${acceptanceData.odo} km` : '--', ref: tr('d_odo_sample') },
        { key: 'd_volt', label: tr('d_volt'), val: acceptanceData?.voltage != null ? `${acceptanceData.voltage} V` : '--', ref: tr('d_volt_sample') },
        { key: 'd_current', label: tr('d_current'), val: acceptanceData?.current != null ? `${acceptanceData.current} A` : '--', ref: tr('d_current_sample') },
        { key: 'd_status', label: tr('d_status'), val: acceptanceData?.batteryStatus || '--', ref: tr('d_status_sample') },
        { key: 'd_soc', label: tr('d_soc'), val: acceptanceData?.soc != null ? `${acceptanceData.soc}%` : '--', ref: tr('d_soc_sample') },
        { key: 'd_soh', label: tr('d_soh'), val: acceptanceData?.soh != null ? `${acceptanceData.soh}%` : '--', ref: tr('d_soh_sample') },
        { key: 'd_cycle', label: tr('d_cycle'), val: acceptanceData?.cycle != null ? `${acceptanceData.cycle}` : '--', ref: tr('d_cycle_sample') },
        { key: 'd_temp', label: tr('d_temp'), val: acceptanceData?.temperature != null ? `${acceptanceData.temperature} °C` : '--', ref: tr('d_temp_sample') },
    ];

    const gKeys = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9', 'g10', 'g11', 'g12', 'g13'];

    return (
        <div
            style={{
                width: 794,
                background: '#ffffff',
                color: '#111827',
                fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif',
                fontSize: 11.5,
                lineHeight: 1.45,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                boxSizing: 'border-box',
            }}
        >
            <div data-pdf-block="true" style={{ paddingBottom: 2 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1.5px solid #111827', paddingBottom: 10, marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {logoSrc ? <img src={logoSrc} alt="IKY-GPS" style={{ width: 52, height: 'auto' }} /> : null}
                        <div>
                            <div style={{ fontSize: 19, fontWeight: 800, color: '#111827', letterSpacing: '-0.2px' }}>{tr('title')}</div>
                            <div style={{ fontSize: 11.5, color: '#4b5563', marginTop: 2 }}>{formatToday(lang)}</div>
                        </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 11, color: '#111827' }}>
                        <div style={{ fontWeight: 700 }}>IMEI: {acceptanceData?.imei || '--'}</div>
                        <div>{acceptanceData?.plate ? `${tr('plateLabel')}: ${acceptanceData.plate}` : ''}</div>
                    </div>
                </div>
                <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 4, padding: '7px 10px' }}>
                    <div style={{ fontWeight: 700, fontSize: 11.5, color: '#111827', marginBottom: 3 }}>{tr('safetyTitle')}</div>
                    <div style={{ fontSize: 11, color: '#374151' }}>• {tr('safety1')} &nbsp;|&nbsp; • {tr('safety2')}</div>
                </div>
            </div>

            <div data-pdf-block="true" style={boxStyle}>
                <h4 style={secTitleStyle}>{tr('deviceInfoTitle')}</h4>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <tbody>
                        <tr>
                            <td style={tdLabelStyle}>{tr('imei')}</td>
                            <td style={tdValStyle}>{lineValue(acceptanceData?.imei)}</td>
                            <td style={tdLabelStyle}>{tr('plateLabel')}</td>
                            <td style={tdValStyle}>{lineValue(acceptanceData?.plate)}</td>
                        </tr>
                        <tr>
                            <td style={tdLabelStyle}>{tr('vehicleTypeLabel')}</td>
                            <td style={tdValStyle}>{lineValue(acceptanceData?.vehicle)}</td>
                            <td style={tdLabelStyle}>{tr('deviceNameLabel')}</td>
                            <td style={tdValStyle}>{lineValue(acceptanceData?.deviceName)}</td>
                        </tr>
                        <tr>
                            <td style={tdLabelStyle}>{tr('customer')}</td>
                            <td style={tdValStyle}>{lineValue(acceptanceData?.customer)}</td>
                            <td style={tdLabelStyle}>{tr('sim')}</td>
                            <td style={tdValStyle}>{lineValue(simNumber)}</td>
                        </tr>
                        <tr>
                            <td style={tdLabelStyle}>{tr('tech')}</td>
                            <td style={tdValStyle}>{lineValue(technicianName)}</td>
                            <td style={tdLabelStyle}>{tr('installTime')}</td>
                            <td style={tdValStyle}>{lineValue(acceptanceData?.installTime)}</td>
                        </tr>
                        <tr>
                            <td style={tdLabelStyle}>{tr('installPos')}</td>
                            <td style={tdValStyle}>{lineValue(installPosition)}</td>
                            <td style={tdLabelStyle}>{tr('firmware')}</td>
                            <td style={tdValStyle}>{lineValue(acceptanceData?.firmware)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div data-pdf-block="true" style={boxStyle}>
                <h4 style={secTitleStyle}>{tr('aTitle')}</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 16px' }}>
                    {['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((k) => (
                        <PdfCheckbox key={k} checked={!!checkedMap[k]} label={tr(k)} />
                    ))}
                </div>
            </div>

            <div data-pdf-block="true" style={boxStyle}>
                <h4 style={secTitleStyle}>{tr('bTitle')}</h4>
                <div style={{ fontSize: 11.5, marginBottom: 6 }}>
                    {tr('bP1')} &nbsp;&nbsp; {tr('bP2')} <b>GSM</b> ________ <b>GPS</b> ________
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, background: '#ffffff', border: '1px solid #d1d5db', padding: 8, borderRadius: 4, marginBottom: 6, fontSize: 11 }}>
                    <div>
                        <div style={{ fontWeight: 700, marginBottom: 2 }}>{tr('gsmTitle')}</div>
                        <div>• {tr('gsmOff')}</div>
                        <div>• {tr('gsmOn')}</div>
                        <div>• {tr('gsmBlink')}</div>
                    </div>
                    <div>
                        <div style={{ fontWeight: 700, marginBottom: 2 }}>{tr('gpsTitle')}</div>
                        <div>• {tr('gpsOff')}</div>
                        <div>• {tr('gpsOn')}</div>
                        <div>• {tr('gpsBlink')}</div>
                    </div>
                </div>
                <PdfCheckbox checked={!!checkedMap.bCheck} label={tr('bCheck')} />
            </div>

            <div data-pdf-block="true" style={boxStyle}>
                <h4 style={secTitleStyle}>{tr('cTitle')}</h4>
                {['c1', 'c2', 'c3'].map((k) => (
                    <PdfCheckbox key={k} checked={!!checkedMap[k]} label={tr(k)} />
                ))}
                <div style={{ marginTop: 6, padding: '6px 9px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 11, color: '#111827' }}>
                    <b>{tr('importantVehicleTitle')}:</b> {tr('importantVehicleP')}
                </div>
            </div>

            <div data-pdf-block="true" style={boxStyle}>
                <h4 style={secTitleStyle}>{tr('dTitle')}</h4>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                    <thead>
                        <tr style={{ background: '#ffffff' }}>
                            <th style={{ padding: '5px 8px', border: '1px solid #9ca3af', textAlign: 'left', width: '28%' }}>{isEn ? 'Parameter' : 'Thông số'}</th>
                            <th style={{ padding: '5px 8px', border: '1px solid #9ca3af', textAlign: 'left', width: '20%' }}>{isEn ? 'Measured' : 'Thực tế API'}</th>
                            <th style={{ padding: '5px 8px', border: '1px solid #9ca3af', textAlign: 'left', width: '34%' }}>{isEn ? 'Reference' : 'Giá trị tham khảo'}</th>
                            <th style={{ padding: '5px 8px', border: '1px solid #9ca3af', textAlign: 'center', width: '18%' }}>{isEn ? 'Check' : 'Kiểm tra'}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {dRows.map((row) => (
                            <tr key={row.key}>
                                <td style={{ padding: '4px 8px', border: '1px solid #d1d5db', fontWeight: 600 }}>{row.label}</td>
                                <td style={{ padding: '4px 8px', border: '1px solid #d1d5db', fontWeight: 700, color: '#111827' }}>{row.val}</td>
                                <td style={{ padding: '4px 8px', border: '1px solid #d1d5db', color: '#374151' }}>{row.ref}</td>
                                <td style={{ padding: '4px 8px', border: '1px solid #d1d5db', textAlign: 'center' }}>
                                    <span style={{ fontWeight: 700, color: '#111827' }}>
                                        {checkedMap[row.key] ? (isEn ? '✓ PASS' : '✓ Đạt') : '☐ ____'}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div data-pdf-block="true" style={boxStyle}>
                <h4 style={secTitleStyle}>{tr('eTitle')}</h4>
                <ol style={{ margin: '0 0 8px 0', paddingLeft: 18, fontSize: 11 }}>
                    {['e1', 'e2', 'e3', 'e4', 'e5'].map((k) => <li key={k} style={{ marginBottom: 2 }}>{tr(k)}</li>)}
                </ol>
                <h4 style={{ ...secTitleStyle, marginTop: 6 }}>{tr('fTitle')}</h4>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11 }}>
                    {['f1', 'f2', 'f3', 'f4', 'f5'].map((k) => <li key={k} style={{ marginBottom: 2 }}>{tr(k)}</li>)}
                </ul>
            </div>

            <div data-pdf-block="true" style={boxStyle}>
                <h4 style={secTitleStyle}>{tr('gTitle')}</h4>
                <div style={{ fontSize: 10.5, color: '#374151', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 4, padding: '5px 8px', marginBottom: 6 }}>
                    {tr('gNote')}
                </div>
                {gKeys.map((k) => <PdfCheckbox key={k} checked={!!checkedMap[k]} label={tr(k)} />)}
            </div>

            <div data-pdf-block="true" style={boxStyle}>
                <h4 style={secTitleStyle}>{tr('criteriaTitle')}</h4>
                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 10 }}>
                    <tbody>
                        <tr>
                            <td style={tdLabelStyle}>{tr('foundDevice')}</td>
                            <td style={tdValStyle}><StatusBadge ok={!!checks?.deviceFound} lang={lang} /></td>
                            <td style={tdLabelStyle}>{tr('online')}</td>
                            <td style={tdValStyle}>
                                <StatusBadge ok={checks?.onlineOk} lang={lang} />
                                {checks?.lastCruiseAgeMin != null ? ` (${checks.lastCruiseAgeMin} ${isEn ? 'min' : 'phút'})` : ''}
                            </td>
                        </tr>
                        <tr>
                            <td style={tdLabelStyle}>{tr('gpsHasCoord')}</td>
                            <td style={tdValStyle}><StatusBadge ok={checks?.gpsOk} lang={lang} /></td>
                            <td style={tdLabelStyle}>{tr('batteryUpdated')}</td>
                            <td style={tdValStyle}>{formatDateTime(diagData?.battery?.updatedAt || diagData?.battery?.time)}</td>
                        </tr>
                        <tr>
                            <td style={tdLabelStyle}>{tr('lastCruiseLatLon')}</td>
                            <td style={tdValStyle}>{acceptanceData?.lat != null && acceptanceData?.lon != null ? `${acceptanceData.lat} / ${acceptanceData.lon}` : '--'}</td>
                            <td style={tdLabelStyle}>{tr('batteryStatus')}</td>
                            <td style={tdValStyle}>{acceptanceData?.batteryStatus || '--'}</td>
                        </tr>
                    </tbody>
                </table>

                <h4 style={secTitleStyle}>{tr('hTitle')}</h4>
                <div style={{ fontSize: 11.5, marginBottom: 4 }}><b>{tr('h1')}</b> {lineValue(noteText, '_____________________________________________________________')}</div>
                <div style={{ fontSize: 11.5, marginBottom: 6 }}><b>{tr('h2')}</b> {lineValue(evidenceText, '____________________________________________________')}</div>
                <div style={{ fontSize: 10.5, color: '#4b5563' }}>{tr('hFooter')}</div>
            </div>
        </div>
    );
}
