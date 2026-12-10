'use client';

import React, { useMemo } from 'react';
import Image from 'next/image';
import { Card, Typography, Divider, Button, Space, Spin, AutoComplete, Input } from 'antd';
import styles from '../SupportPage.module.css';
import logo from '../../assets/logo-iky.webp';
import { useInstallAcceptance } from '../hooks/useInstallAcceptance';
import AcceptanceDocument from './AcceptanceDocument';
import AcceptanceDiagnosticModal from './AcceptanceDiagnosticModal';
import AcceptancePdfTemplate from './AcceptancePdfTemplate';

const { Title, Text } = Typography;

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const highlight = (text, keyword) => {
    const str = String(text ?? '');
    const key = String(keyword ?? '').trim();
    if (!key) return str;
    const re = new RegExp(escapeRegExp(key), 'ig'); 
    const parts = str.split(re);
    const matches = str.match(re) || [];
    const out = [];
    for (let i = 0; i < parts.length; i += 1) {
        out.push(<span key={`p-${i}`}>{parts[i]}</span>);
        if (i < matches.length) {
            out.push(   
                <span key={`m-${i}`} style={{ background: '#fff2b8', padding: '0 2px', borderRadius: 3 }}>
                    {matches[i]}
                </span>,
            );
        }
    }
    return <>{out}</>;
};

const formatToday = (lang = 'vi') => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return lang === 'en' ? `Date: ${dd}/${mm}/${yyyy}` : `Ngày: ${dd}/${mm}/${yyyy}`;
};

export default function InstallAcceptanceProcess() {
    const {
        lang, tr, searchText, setSearchText, selectedImei, setSelectedImei,
        diagOpen, setDiagOpen, loading, loadingDevices, diagErr, diagData, exportingPdf,
        technicianName, setTechnicianName, simNumber, setSimNumber, installPosition, setInstallPosition,
        noteText, setNoteText, evidenceText, setEvidenceText, checkedMap, toggleCheck,
        allDevices, captureRef, pdfRef, acceptanceData, checks,
        ensureAllDevicesLoaded, runDiagnostic, exportScreenshot, exportAcceptancePDF,
    } = useInstallAcceptance();

    const options = useMemo(() => {
        const kw = String(searchText || '').trim().toLowerCase();
        if (!allDevices.length) return [];
        const filtered = !kw
            ? allDevices.slice(0, 30)
            : allDevices
                  .filter((d) => {
                      const imei = String(d?.imei || '').toLowerCase();
                      const plate = String(d?.license_plate || '').toLowerCase();
                      const vname = String(d?.vehicle_category_id?.name || '').toLowerCase();
                      const dname = String(d?.device_category_id?.name || '').toLowerCase();
                      return imei.includes(kw) || plate.includes(kw) || vname.includes(kw) || dname.includes(kw);
                  })
                  .slice(0, 50);

        return filtered.map((d) => {
            const imei = String(d?.imei || '');
            const plate = String(d?.license_plate || '');
            const vname = String(d?.vehicle_category_id?.name || '');
            const dname = String(d?.device_category_id?.name || '');
            return {
                value: imei,
                label: (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                            <Text strong>{highlight(imei, searchText)}</Text>
                            {plate ? <Text type="secondary">{highlight(plate, searchText)}</Text> : null}
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                            {vname ? <Text type="secondary">{highlight(vname, searchText)}</Text> : null}
                            {dname ? <Text type="secondary">• {highlight(dname, searchText)}</Text> : null}
                        </div>
                    </div>
                ),
            };
        });
    }, [allDevices, searchText]);

    return (
        <>
            <Card variant="borderless" className={styles.supportCard}>
                <div className={styles.acceptanceHeader}>
                    <Image src={logo?.src} alt="IKY-GPS Logo" width={120} height={40} className={styles.acceptanceLogo} />
                    <div>
                        <Title level={3} className={styles.acceptanceTitle}>{tr('title')}</Title>
                        <Text type="secondary">{formatToday(lang)}</Text>
                    </div>
                </div>

                <Divider />

                <Card size="small" style={{ background: 'rgba(0,0,0,0.02)' }}>
                    <Space orientation="vertical" style={{ width: '100%' }} size={8}>
                        <Text strong>{tr('diagBlockTitle')}</Text>
                        <div className={styles.diagRow}>
                            <AutoComplete
                                className={styles.imeiAuto}
                                options={options}
                                value={searchText}
                                onFocus={ensureAllDevicesLoaded}
                                onChange={(v) => {
                                    const next = v ?? '';
                                    setSearchText(next);
                                    setSelectedImei(next);
                                }}
                                onSearch={async () => { await ensureAllDevicesLoaded(); }}
                                onSelect={(value) => {
                                    setSearchText(value);
                                    setSelectedImei(value);
                                    runDiagnostic(value);
                                }}
                                notFoundContent={loadingDevices ? <Spin size="small" /> : null}
                                allowClear
                                popupMatchSelectWidth={false}
                            >
                                <Input
                                    placeholder={tr('imeiPlaceholder')}
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    autoComplete="off"
                                    onKeyDown={(e) => { if (e.key === 'Enter') runDiagnostic(selectedImei || searchText); }}
                                />
                            </AutoComplete>
                            <Button
                                className={styles.diagBtn}
                                type="primary"
                                onClick={() => runDiagnostic(selectedImei || searchText)}
                                loading={loading}
                            >
                                {tr('diagnoseBtn')}
                            </Button>
                        </div>
                        <Text type="secondary">{tr('diagHint')}</Text>
                    </Space>
                </Card>

                <Divider />

                <Title level={5}>{lang === 'en' ? 'Additional info before PDF export' : 'Thông tin bổ sung trước khi xuất PDF'}</Title>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Input placeholder={lang === 'en' ? 'Technician' : 'Kỹ thuật viên'} value={technicianName} onChange={(e) => setTechnicianName(e.target.value)} />
                    <Input placeholder="SIM / IMSI" value={simNumber} onChange={(e) => setSimNumber(e.target.value)} />
                    <Input placeholder={lang === 'en' ? 'Install location' : 'Vị trí lắp'} value={installPosition} onChange={(e) => setInstallPosition(e.target.value)} />
                    <Input placeholder={lang === 'en' ? 'Notes / anomalies' : 'Ghi chú / bất thường'} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
                    <Input placeholder={lang === 'en' ? 'Photos / evidence path' : 'Ảnh / bằng chứng lưu ở'} value={evidenceText} onChange={(e) => setEvidenceText(e.target.value)} />
                </div>

                <Divider />

                <AcceptanceDocument
                    tr={tr}
                    lang={lang}
                    formatToday={formatToday}
                    acceptanceData={acceptanceData}
                    diagData={diagData}
                    checks={checks}
                    checkedMap={checkedMap}
                    onToggleCheck={toggleCheck}
                    technicianName={technicianName}
                    simNumber={simNumber}
                    installPosition={installPosition}
                    noteText={noteText}
                    evidenceText={evidenceText}
                    logoSrc={logo?.src}
                />

                <Divider />

                <Space wrap>
                    <Button onClick={exportScreenshot} disabled={!diagData}>{tr('screenshotBtn')}</Button>
                    <Button type="primary" onClick={exportAcceptancePDF} loading={exportingPdf} disabled={!diagData}>
                        {lang === 'en' ? 'Export Acceptance PDF' : 'Xuất PDF nghiệm thu'}
                    </Button>
                </Space>

                <AcceptanceDiagnosticModal
                    open={diagOpen}
                    onClose={() => setDiagOpen(false)}
                    loading={loading}
                    diagErr={diagErr}
                    diagData={diagData}
                    checks={checks}
                    acceptanceData={acceptanceData}
                    captureRef={captureRef}
                    lang={lang}
                    tr={tr}
                    onRefresh={(imei) => runDiagnostic(imei)}
                    onExportScreenshot={exportScreenshot}
                    onExportPdf={exportAcceptancePDF}
                    exportingPdf={exportingPdf}
                />
            </Card>

            <div style={{ position: 'fixed', left: '-99999px', top: 0, zIndex: -1, background: '#fff', width: '794px' }}>
                <div ref={pdfRef}>
                    <AcceptancePdfTemplate
                        tr={tr}
                        lang={lang}
                        formatToday={formatToday}
                        acceptanceData={acceptanceData}
                        diagData={diagData}
                        checks={checks}
                        checkedMap={checkedMap}
                        technicianName={technicianName}
                        simNumber={simNumber}
                        installPosition={installPosition}
                        noteText={noteText}
                        evidenceText={evidenceText}
                        logoSrc={logo?.src}
                    />
                </div>
            </div>
        </>
    );
}
