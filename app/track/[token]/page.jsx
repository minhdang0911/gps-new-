'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import MqttConnector from '../../components/MqttConnector';
import markerIconStop from '../../assets/marker-red.png';
import markerRun from '../../assets/marker-run.png';
import markerRun50 from '../../assets/marker-run50.png';
import markerRun80 from '../../assets/marker-run80.png';

const pickMarkerSrc = (speed) => {
    const v = Number(speed) || 0;
    if (v > 80) return markerRun80.src || markerRun80;
    if (v > 50) return markerRun50.src || markerRun50;
    if (v > 0) return markerRun.src || markerRun;
    return markerIconStop.src || markerIconStop;
};

const ExpiredSvg = () => (
    <svg width="88" height="88" viewBox="0 0 88 88" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ margin: '0 auto 14px' }}>
        <circle cx="44" cy="44" r="40" fill="#FEF2F2" stroke="#FECACA" strokeWidth="2" />
        <circle cx="44" cy="44" r="26" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2.5" />
        <path d="M44 29V44L53 49" stroke="#EF4444" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="64" cy="64" r="12" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2.5" />
        <path d="M60 60L68 68M68 60L60 68" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
);

export default function PublicTrackPage() {
    const params = useParams();
    const token = params?.token;
    const [data, setData] = useState(null);
    const [expired, setExpired] = useState(false);
    const [loading, setLoading] = useState(true);
    const [liveTick, setLiveTick] = useState(false);
    const [activeTab, setActiveTab] = useState('status'); // 'status' | 'battery'

    const mapContainerRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markerRef = useRef(null);

    useEffect(() => {
        if (!token) return;
        fetch(`/api/share-link?token=${encodeURIComponent(token)}`)
            .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
            .then(({ ok, j }) => {
                if (!ok || !j?.data) {
                    setExpired(true);
                } else {
                    setData(j.data);
                    if (new Date(j.data.expiresAt).getTime() <= Date.now()) {
                        setExpired(true);
                    }
                }
            })
            .catch(() => setExpired(true))
            .finally(() => setLoading(false));
    }, [token]);

    useEffect(() => {
        if (!data?.expiresAt || expired) return;
        const msLeft = new Date(data.expiresAt).getTime() - Date.now();
        if (msLeft <= 0) {
            setExpired(true);
            return;
        }
        const timer = setTimeout(() => setExpired(true), msLeft);
        return () => clearTimeout(timer);
    }, [data?.expiresAt, expired]);

    // Initialize full-screen Leaflet map
    useEffect(() => {
        if (loading || expired || !data || !mapContainerRef.current || mapInstanceRef.current) return;
        let cancelled = false;

        (async () => {
            const L = (await import('leaflet')).default;
            await import('leaflet/dist/leaflet.css');
            if (cancelled || !mapContainerRef.current) return;

            const lat = Number(data.lat) || 10.762622;
            const lon = Number(data.lon) || 106.660172;

            const map = L.map(mapContainerRef.current, {
                center: [lat, lon],
                zoom: data.lat != null ? 16 : 6,
                zoomControl: true,
            });
            mapInstanceRef.current = map;

            L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
                attribution: '&copy; Google Maps',
                maxZoom: 20,
            }).addTo(map);

            if (data.lat != null && data.lon != null) {
                const icon = L.icon({
                    iconUrl: pickMarkerSrc(data.speed),
                    iconSize: [34, 42],
                    iconAnchor: [17, 42],
                });
                markerRef.current = L.marker([lat, lon], { icon }).addTo(map);
            }
        })();

        return () => {
            cancelled = true;
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
                markerRef.current = null;
            }
        };
    }, [loading, expired, Boolean(data)]);

    // Move marker smoothly when lat/lon updates via MQTT
    useEffect(() => {
        const map = mapInstanceRef.current;
        if (!map || data?.lat == null || data?.lon == null) return;
        const lat = Number(data.lat);
        const lon = Number(data.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        if (markerRef.current) {
            markerRef.current.setLatLng([lat, lon]);
        }
        map.panTo([lat, lon], { animate: true });
    }, [data?.lat, data?.lon]);

    const lastGeoRef = useRef(0);
    const handleMqttMessage = useCallback((topic, payload) => {
        let msg = payload;
        if (typeof msg === 'string') {
            try { msg = JSON.parse(msg); } catch { return; }
        }
        if (!msg || typeof msg !== 'object') return;
        const lat = msg.lat ?? msg.latitude;
        const lon = msg.lon ?? msg.lng ?? msg.longitude;
        const speed = msg.speed ?? msg.spd;
        const battery = msg.battery ?? msg.bat ?? msg.soc ?? msg.pin;
        setData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                lat: lat != null ? Number(lat) : prev.lat,
                lon: lon != null ? Number(lon) : prev.lon,
                speed: speed != null ? Number(speed) : prev.speed,
                battery: battery != null ? Number(battery) : prev.battery,
                updatedAt: new Date().toISOString(),
            };
        });
        if (lat != null && lon != null && Date.now() - lastGeoRef.current > 8000) {
            lastGeoRef.current = Date.now();
            fetch(`/api/geocode/reverse?lat=${lat}&lon=${lon}`)
                .then((r) => r.json())
                .then((g) => {
                    const addr = g?.address || g?.display_name;
                    if (addr) setData((prev) => (prev ? { ...prev, address: addr } : prev));
                })
                .catch(() => {});
        }
        setLiveTick(true);
        setTimeout(() => setLiveTick(false), 900);
    }, []);

    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
                <span className="iky-wave-text">Đang tải vị trí xe...</span>
            </div>
        );
    }

    if (expired || !data) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: 20 }}>
                <div style={{ background: '#fff', borderRadius: 16, padding: '32px 24px', maxWidth: 400, width: '100%', textAlign: 'center', boxShadow: '0 14px 36px rgba(15,23,42,0.08)', border: '1px solid #fee2e2' }}>
                    <ExpiredSvg />
                    <div style={{ fontSize: 17, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                        Link chia sẻ đã hết hạn
                    </div>
                    <div style={{ fontSize: 13.5, color: '#64748b', lineHeight: 1.5 }}>
                        Liên kết theo dõi trạng thái xe này đã hết thời gian hiệu lực hoặc không tồn tại.
                    </div>
                </div>
            </div>
        );
    }

    const hasCoords = data.lat != null && data.lon != null;
    const batPct = data.battery != null ? Math.min(100, Math.max(0, Number(data.battery))) : null;

    return (
        <>
            {/* Chỉ nhận telemetry realtime, tuyệt đối không gắn điều khiển */}
            <MqttConnector imei={data.imei} onMessage={handleMqttMessage} />

            <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
                <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />

                {/* Floating 2-tab Card (Trạng thái | Trạng thái Pin) */}
                <div
                    style={{
                        position: 'absolute',
                        top: 16,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: 'min(390px, calc(100vw - 24px))',
                        background: 'rgba(255, 255, 255, 0.96)',
                        backdropFilter: 'blur(8px)',
                        borderRadius: 12,
                        boxShadow: '0 12px 32px rgba(15, 23, 42, 0.18)',
                        border: '1px solid rgba(226, 232, 240, 0.9)',
                        zIndex: 1000,
                        overflow: 'hidden',
                    }}
                >
                    {/* Header bar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 14px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, color: '#16a34a' }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: liveTick ? '#22c55e' : '#16a34a', transition: 'transform 0.2s', transform: liveTick ? 'scale(1.4)' : 'scale(1)' }} />
                            LIVE · CHỈ XEM
                        </span>
                        <span style={{ fontSize: 11, color: '#64748b' }}>
                            Hết hạn: {new Date(data.expiresAt).toLocaleString('vi-VN')}
                        </span>
                    </div>

                    {/* 2 Tabs */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderBottom: '1px solid #e2e8f0', background: '#fff' }}>
                        <button
                            type="button"
                            onClick={() => setActiveTab('status')}
                            style={{
                                padding: '9px 12px',
                                border: 'none',
                                borderBottom: activeTab === 'status' ? '2px solid #2563eb' : '2px solid transparent',
                                background: 'transparent',
                                color: activeTab === 'status' ? '#2563eb' : '#64748b',
                                fontSize: 13,
                                fontWeight: activeTab === 'status' ? 700 : 500,
                                cursor: 'pointer',
                            }}
                        >
                            Trạng thái
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('battery')}
                            style={{
                                padding: '9px 12px',
                                border: 'none',
                                borderBottom: activeTab === 'battery' ? '2px solid #2563eb' : '2px solid transparent',
                                background: 'transparent',
                                color: activeTab === 'battery' ? '#2563eb' : '#64748b',
                                fontSize: 13,
                                fontWeight: activeTab === 'battery' ? 700 : 500,
                                cursor: 'pointer',
                            }}
                        >
                            Trạng thái Pin
                        </button>
                    </div>

                    {/* Tab Content */}
                    <div style={{ padding: '12px 14px', fontSize: 12.5, color: '#334155', lineHeight: 1.65 }}>
                        {activeTab === 'status' ? (
                            <>
                                <div><b>Biển số xe:</b> {data.licensePlate || data.imei}</div>
                                {data.driver && <div><b>Lái xe:</b> {data.driver}</div>}
                                {data.firmware && <div><b>Phiên bản:</b> {data.firmware}</div>}
                                {data.vehicleType && <div><b>Loại xe:</b> {data.vehicleType}</div>}
                                {data.deviceType && <div><b>Dòng thiết bị:</b> {data.deviceType}</div>}
                                <div><b>Tại thời điểm:</b> {data.updatedAt ? new Date(data.updatedAt).toLocaleString('vi-VN') : '--'}</div>
                                <div><b>Vận tốc:</b> {data.speed ?? 0} km/h</div>
                                {data.odo != null && <div><b>ODO:</b> {Number(data.odo).toFixed(2)} km</div>}
                                <div><b>Vị trí:</b> {data.address || (hasCoords ? `${data.lat}, ${data.lon}` : 'Chưa có toạ độ')}</div>
                                {hasCoords && (
                                    <div><b>Toạ độ:</b> {Number(data.lat).toFixed(6)}, {Number(data.lon).toFixed(6)}</div>
                                )}
                            </>
                        ) : (
                            <div style={{ padding: '6px 0' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                                    <span style={{ fontWeight: 600 }}>Mức pin hiện tại</span>
                                    <span style={{ fontWeight: 700, color: batPct != null && batPct < 20 ? '#ef4444' : '#16a34a' }}>
                                        {batPct != null ? `${batPct}%` : '--%'}
                                    </span>
                                </div>
                                <div style={{ height: 10, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }}>
                                    <div
                                        style={{
                                            height: '100%',
                                            width: `${batPct ?? 0}%`,
                                            background: batPct != null && batPct < 20 ? '#ef4444' : '#16a34a',
                                            transition: 'width 0.3s ease',
                                        }}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
