'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import html2canvas from 'html2canvas';
import { getDevices, getDeviceInfo } from '../../lib/api/devices';
import { getBatteryStatusByImei } from '../../lib/api/batteryStatus';
import { getLastCruise } from '../../lib/api/cruise';
import { useAuthStore } from '../../stores/authStore';
import { acceptanceTranslations } from '../data/acceptanceI18n';
import { exportAcceptancePdfFromBlocks } from '../util/exportAcceptancePdf';
import {
    isValidImei,
    formatFileDateTime,
    slugFileName,
    normalizeBattery,
    normalizeCruise,
    extractDeviceSim,
    buildAcceptanceData,
    computeAcceptanceChecks,
    buildAutoCheckedMap,
} from '../util/acceptanceHelpers';

export function useInstallAcceptance() {
    const pathname = usePathname() || '/support';
    const router = useRouter();
    const searchParams = useSearchParams();

    const isEnFromPath = useMemo(() => {
        const segments = pathname.split('/').filter(Boolean);
        return segments[segments.length - 1] === 'en';
    }, [pathname]);

    const lang = useMemo(() => {
        if (typeof window === 'undefined') return 'vi';
        if (isEnFromPath) {
            try { localStorage.setItem('iky_lang', 'en'); } catch {}
            return 'en';
        }
        try {
            return localStorage.getItem('iky_lang') === 'en' ? 'en' : 'vi';
        } catch {
            return 'vi';
        }
    }, [isEnFromPath]);

    const tr = (key) => acceptanceTranslations[key]?.[lang] ?? key;

    const [searchText, setSearchText] = useState('');
    const [selectedImei, setSelectedImei] = useState('');
    const [diagOpen, setDiagOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loadingDevices, setLoadingDevices] = useState(false);
    const [diagErr, setDiagErr] = useState('');
    const [diagData, setDiagData] = useState(null);
    const [exportingPdf, setExportingPdf] = useState(false);

    const [technicianName, setTechnicianName] = useState('');
    const [simNumber, setSimNumber] = useState('');
    const [installPosition, setInstallPosition] = useState('');
    const [noteText, setNoteText] = useState('');
    const [evidenceText, setEvidenceText] = useState('');
    const [checkedMap, setCheckedMap] = useState({});

    const [allDevices, setAllDevices] = useState([]);
    const loadedAllRef = useRef(false);
    const captureRef = useRef(null);
    const pdfRef = useRef(null);
    const diagReqSeqRef = useRef(0);
    const lastAutoImeiRef = useRef('');
    const lastSyncedUrlImeiRef = useRef('');

    const syncUrlImei = useCallback((nextImei) => {
        const clean = String(nextImei || '').trim().replace(/\/en$/i, '');
        if (lastSyncedUrlImeiRef.current === clean) return;
        lastSyncedUrlImeiRef.current = clean;
        const params = new URLSearchParams(searchParams.toString());
        params.delete('lang');
        params.set('tab', 'acceptance');
        if (clean) params.set('imei', clean);
        else params.delete('imei');
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }, [pathname, router, searchParams]);

    const authToken = useAuthStore((s) => s.accessToken);

    const getToken = () => {
        if (authToken) return authToken;
        const storeToken = useAuthStore.getState()?.accessToken;
        if (storeToken) return storeToken;
        try {
            return (
                localStorage.getItem('accessToken') ||
                localStorage.getItem('token') ||
                localStorage.getItem('access_token') ||
                localStorage.getItem('jwt') ||
                ''
            );
        } catch {
            return '';
        }
    };

    const acceptanceData = useMemo(() => buildAcceptanceData(diagData, lang), [diagData, lang]);
    const checks = useMemo(() => computeAcceptanceChecks(diagData), [diagData]);
    const toggleCheck = (key) => setCheckedMap((prev) => ({ ...prev, [key]: !prev[key] }));

    const exportScreenshot = async () => {
        if (!captureRef.current) return;
        try {
            const canvas = await html2canvas(captureRef.current, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
            });
            const link = document.createElement('a');
            link.download = `iky-diagnostic-${diagData?.imei || 'device'}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (err) {
            console.error('Screenshot error:', err);
        }
    };

    const exportAcceptancePDF = async () => {
        if (!diagData || !pdfRef.current) return;
        setExportingPdf(true);
        try {
            const deviceName = slugFileName(acceptanceData?.plate || acceptanceData?.vehicle || 'device');
            const dateStr = formatFileDateTime(new Date());
            const fileName =
                lang === 'en'
                    ? `acceptance-report-${deviceName}-${dateStr}.pdf`
                    : `phieu-nghiem-thu-${deviceName}-${dateStr}.pdf`;

            await exportAcceptancePdfFromBlocks(pdfRef.current, fileName, {
                footerTitle: lang === 'en' ? 'IKY-GPS | Installation Acceptance Report' : 'IKY-GPS | Phieu nghiem thu lap dat',
                lang,
            });
        } catch (err) {
            console.error('PDF export error:', err);
        } finally {
            setExportingPdf(false);
        }
    };

    const ensureAllDevicesLoaded = async () => {
        if (loadedAllRef.current) return;
        loadedAllRef.current = true;
        setLoadingDevices(true);
        try {
            const res = await getDevices();
            const list = res?.devices || res?.data || res || [];
            setAllDevices(Array.isArray(list) ? list : []);
        } catch (e) {
            loadedAllRef.current = false;
            console.error(e);
        } finally {
            setLoadingDevices(false);
        }
    };

    const runDiagnostic = async (imeiArg, { silent = false } = {}) => {
        const imei = String(imeiArg || '').trim();
        const reqSeq = ++diagReqSeqRef.current;
        setDiagErr('');

        if (!isValidImei(imei)) {
            if (!silent) {
                setDiagData(null);
                setDiagErr(tr('invalidImei'));
                setDiagOpen(true);
            }
            return;
        }

        if (!silent) setDiagOpen(true);
        setLoading(true);
        syncUrlImei(imei);

        try {
            const token = getToken();
            let fromCache = allDevices.find((d) => String(d?.imei || '').trim() === imei) || null;

            if (!fromCache) {
                const devicesRes = await getDevices({ imei, page: 1, limit: 10 });
                const list = devicesRes?.devices || devicesRes?.data || devicesRes || [];
                const arr = Array.isArray(list) ? list : [];
                fromCache = arr.find((d) => String(d?.imei || '').trim() === imei) || arr[0] || null;
            }

            let deviceDetail = fromCache || null;
            if (fromCache?._id && token) {
                try {
                    const detailRes = await getDeviceInfo(token, fromCache._id);
                    const unwrapped = detailRes?.device || detailRes?.data || detailRes;
                    if (unwrapped && typeof unwrapped === 'object') {
                        deviceDetail = { ...fromCache, ...unwrapped };
                    }
                } catch {
                    deviceDetail = fromCache;
                }
            }

            const [bRes, cRes] = await Promise.allSettled([
                token ? getBatteryStatusByImei(token, imei) : Promise.resolve(null),
                getLastCruise(imei),
            ]);

            if (reqSeq !== diagReqSeqRef.current) return;

            setDiagData({
                imei,
                tokenPresent: !!token,
                device: deviceDetail,
                battery: bRes.status === 'fulfilled' ? normalizeBattery(bRes.value) : null,
                lastCruise: cRes.status === 'fulfilled' ? normalizeCruise(cRes.value) : null,
            });
        } catch (e) {
            if (reqSeq !== diagReqSeqRef.current) return;
            const msg = e?.message || e?.error || (typeof e === 'string' ? e : JSON.stringify(e));
            setDiagErr(tr('errPrefix') + msg);
        } finally {
            if (reqSeq === diagReqSeqRef.current) setLoading(false);
        }
    };

    const runDiagnosticRef = useRef(runDiagnostic);
    runDiagnosticRef.current = runDiagnostic;

    useEffect(() => {
        const urlImei = String(searchParams.get('imei') || '').trim().replace(/\/en$/i, '');
        if (urlImei === lastSyncedUrlImeiRef.current) return;
        lastSyncedUrlImeiRef.current = urlImei;
        if (urlImei) {
            setSearchText(urlImei);
            setSelectedImei(urlImei);
        }
    }, [searchParams]);

    useEffect(() => {
        if (!diagData?.imei) return;
        const isNewImei = diagData.imei !== lastAutoImeiRef.current;
        const autoTicks = buildAutoCheckedMap(acceptanceData, checks);
        if (isNewImei) {
            lastAutoImeiRef.current = diagData.imei;
            setSimNumber(extractDeviceSim(diagData.device, diagData.lastCruise));
            setInstallPosition('');
            setCheckedMap(autoTicks);
        } else {
            setCheckedMap((prev) => ({ ...prev, ...autoTicks }));
        }
    }, [diagData, acceptanceData, checks]);

    useEffect(() => {
        const clean = String(searchText || '').trim();
        if (!clean) {
            diagReqSeqRef.current += 1;
            lastAutoImeiRef.current = '';
            setDiagData(null);
            setDiagErr('');
            setSimNumber('');
            setInstallPosition('');
            setCheckedMap({});
            if (lastSyncedUrlImeiRef.current) syncUrlImei('');
            return;
        }
        if (clean === lastAutoImeiRef.current) return;
        const exactInCache = allDevices.some((d) => String(d?.imei || '').trim() === clean);
        const looksCompleteImei = /^\d{15,20}$/.test(clean) || (isValidImei(clean) && exactInCache);
        if (!looksCompleteImei) return;

        const timer = setTimeout(() => {
            runDiagnosticRef.current?.(clean, { silent: true });
        }, 350);
        return () => clearTimeout(timer);
    }, [searchText, allDevices, syncUrlImei]);

    return {
        lang,
        tr,
        searchText,
        setSearchText,
        selectedImei,
        setSelectedImei,
        diagOpen,
        setDiagOpen,
        loading,
        loadingDevices,
        diagErr,
        diagData,
        exportingPdf,
        technicianName,
        setTechnicianName,
        simNumber,
        setSimNumber,
        installPosition,
        setInstallPosition,
        noteText,
        setNoteText,
        evidenceText,
        setEvidenceText,
        checkedMap,
        toggleCheck,
        allDevices,
        captureRef,
        pdfRef,
        acceptanceData,
        checks,
        ensureAllDevicesLoaded,
        runDiagnostic,
        exportScreenshot,
        exportAcceptancePDF,
    };
}
