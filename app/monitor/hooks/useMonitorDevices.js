'use client';

import { useState, useEffect, useMemo, useRef, useCallback, useDeferredValue } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Pusher from 'pusher-js';
import { getDevices } from '../../lib/api/devices';
import { getLastCruiseList } from '../../lib/api/report';
import { getSharedPaygpsExpMap, getCachedPaygpsExpMap } from '../../lib/api/paygps';
import { getCachedDevices, setCachedDevices, subscribeDevicesSync } from '../../util/deviceCache';
import { MAX_DEVICE_LIMIT } from '../../lib/constants';
import { matchVehicleSearch } from '../../lib/search/canonicalVehicleSearch';
import { matchesDeviceExpirationFilter } from '../util/monitorExpiration';

export function useMonitorDevices({ token, onDeviceSelectReset, onOpenPopup }) {
    const queryClient = useQueryClient();

    const [selectedDevice, setSelectedDevice] = useState(null);
    const selectedDeviceRef = useRef(selectedDevice);
    useEffect(() => {
        selectedDeviceRef.current = selectedDevice;
    }, [selectedDevice]);

    const [searchText, setSearchText] = useState('');
    const deferredSearchText = useDeferredValue(searchText);
    const [statusFilter, setStatusFilter] = useState('all');
    const [expFilter, setExpFilter] = useState('all');

    const devicesQuery = useQuery({
        queryKey: ['monitor', 'devices', token],
        enabled: !!token,
        queryFn: async () => {
            const data = await getDevices({ page: 1, limit: MAX_DEVICE_LIMIT });
            if (data?.devices?.length) {
                setCachedDevices(data.devices);
            }
            return data;
        },
        placeholderData: () => {
            const cached = getCachedDevices();
            if (cached && cached.length > 0) {
                return { devices: cached };
            }
            return undefined;
        },
        staleTime: 0,
        gcTime: 10 * 60_000,
        refetchOnMount: 'always',
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

    const deviceList = devicesQuery.data?.devices || [];
    const loadingDevices = devicesQuery.isLoading && deviceList.length === 0;

    useEffect(() => {
        if (!token) return;
        return subscribeDevicesSync((detail) => {
            if (detail?.type !== 'remote-sync') {
                const fresh = getCachedDevices();
                if (fresh.length) {
                    queryClient.setQueryData(['monitor', 'devices', token], (old) => ({
                        ...(old || {}),
                        devices: fresh,
                    }));
                }
            }
            queryClient.invalidateQueries({ queryKey: ['monitor', 'devices', token] });
            queryClient.invalidateQueries({ queryKey: ['monitor', 'deviceInfo', token] });
        });
    }, [token, queryClient]);

    const expQuery = useQuery({
        queryKey: ['shared', 'paygps-exp', token],
        enabled: !!token,
        queryFn: async () => {
            const res = await getSharedPaygpsExpMap();
            return res?.map || {};
        },
        placeholderData: () => getCachedPaygpsExpMap(),
        staleTime: 0,
        gcTime: 10 * 60_000,
        refetchOnMount: 'always',
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    const expByImei = expQuery.data || {};

    useEffect(() => {
        if (!deviceList.length) {
            if (selectedDeviceRef.current) setSelectedDevice(null);
            return;
        }

        let preselectImei = null;
        let preselectId = null;

        if (typeof window !== 'undefined') {
            try {
                const params = new URLSearchParams(window.location.search);
                preselectImei = params.get('imei') || params.get('dev');
                preselectId = params.get('deviceId') || params.get('id');

                if (!preselectImei && !preselectId) {
                    preselectImei = localStorage.getItem('iky_preselect_imei');
                    preselectId = localStorage.getItem('iky_preselect_device_id');
                }

                localStorage.removeItem('iky_preselect_imei');
                localStorage.removeItem('iky_preselect_device_id');
            } catch (_) {}
        }

        let target = null;
        if (preselectImei) {
            target = deviceList.find((d) => d.imei === preselectImei);
        }
        if (!target && preselectId) {
            target = deviceList.find((d) => d._id === preselectId);
        }
        if (!target && selectedDeviceRef.current) {
            target = deviceList.find(
                (d) => d._id === selectedDeviceRef.current._id || d.imei === selectedDeviceRef.current.imei
            );
        }
        if (!target) {
            target = deviceList[0];
        }

        if (target) {
            const current = selectedDeviceRef.current;
            const isInitial = !current;
            const isChanged =
                !current ||
                current._id !== target._id ||
                current.imei !== target.imei ||
                current.license_plate !== target.license_plate ||
                current.driver !== target.driver ||
                current.phone_number !== target.phone_number ||
                current.status !== target.status;
            if (isChanged) {
                setSelectedDevice(target);
                if (isInitial) onOpenPopup?.();
                if (preselectImei || preselectId) {
                    setSearchText(target.license_plate || target.imei || '');
                }
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [deviceList]);

    const lastCruiseListQuery = useQuery({
        queryKey: ['monitor', 'last-cruise-list'],
        queryFn: () => getLastCruiseList({ page: 1, limit: 2000 }),
        enabled: Boolean(token),
        staleTime: 60 * 1000,
    });

    useEffect(() => {
        const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
        const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'ap1';
        if (!key || !token) return;

        const pusher = new Pusher(key, { cluster });
        const channel = pusher.subscribe('devices-channel');
        channel.bind('devices-updated', () => {
            queryClient.invalidateQueries({ queryKey: ['monitor', 'devices'] });
            queryClient.invalidateQueries({ queryKey: ['monitor', 'last-cruise-list'] });
        });

        return () => {
            channel.unbind_all();
            channel.unsubscribe();
            pusher.disconnect();
        };
    }, [token, queryClient]);

    const lastCruiseByImei = useMemo(() => {
        const raw = lastCruiseListQuery.data;
        const list = Array.isArray(raw)
            ? raw
            : Array.isArray(raw?.data?.data)
              ? raw.data.data
              : Array.isArray(raw?.data)
                ? raw.data
                : raw?.items || raw?.devices || [];
        const map = {};
        list.forEach((c) => {
            const imei = c?.dev || c?.imei ? String(c.dev || c.imei).trim() : '';
            if (imei) map[imei] = c;
        });
        return map;
    }, [lastCruiseListQuery.data]);

    const isDeviceOnline = useCallback((d) => {
        if (!d) return false;
        const imei = d?.imei ? String(d.imei).trim() : '';
        const cruise = imei ? lastCruiseByImei[imei] : null;
        if (!cruise) return false;
        const updated = cruise.updatedAt || cruise.createdAt;
        return updated ? Date.now() - new Date(updated).getTime() < 24 * 60 * 60 * 1000 : false;
    }, [lastCruiseByImei]);

    const { onlineCount, offlineCount } = useMemo(() => {
        let online = 0;
        let offline = 0;
        (deviceList || []).forEach((d) => {
            if (isDeviceOnline(d)) online += 1;
            else offline += 1;
        });
        return { onlineCount: online, offlineCount: offline };
    }, [deviceList, isDeviceOnline]);

    const filteredDevices = useMemo(() => {
        if (!deviceList?.length) return [];
        const matchesFilters = (d) => {
            const isOnline = isDeviceOnline(d);
            if (statusFilter === 'online' && !isOnline) return false;
            if (statusFilter === 'offline' && isOnline) return false;
            return matchesDeviceExpirationFilter(d, expByImei, expFilter);
        };

        const rawKw = (searchText || '').trim();
        if (!rawKw) {
            return deviceList.filter(matchesFilters);
        }

        const kwLower = rawKw.toLowerCase();
        const directMatches = deviceList.filter((d) => {
            if (!matchesFilters(d)) return false;
            const plate = (d.license_plate || '').toLowerCase();
            const imei = (d.imei || '').toLowerCase();
            const phone = (d.phone_number || '').toLowerCase();
            const driver = (d.driver || '').toLowerCase();
            return plate.includes(kwLower) || imei.includes(kwLower) || phone.includes(kwLower) || driver.includes(kwLower);
        });

        if (directMatches.length > 0) {
            return directMatches;
        }

        return deviceList.filter((d) => matchesFilters(d) && matchVehicleSearch(d, rawKw, { allowFuzzy: true }));
    }, [deviceList, searchText, statusFilter, expFilter, expByImei]);

    const listContainerRef = useRef(null);

    useEffect(() => {
        if (listContainerRef.current) {
            listContainerRef.current.scrollTop = 0;
        }
    }, [searchText, statusFilter, expFilter]);

    const handleSelectDevice = useCallback(async (device) => {
        if (!device) return;

        const currentSel = selectedDeviceRef.current;
        const sameDevice = currentSel?._id === device._id && currentSel?.imei === device.imei;

        if (sameDevice) {
            onOpenPopup?.();
            if (!token) return;

            const now = Date.now();
            const STALE_MS = 10_000;

            const keyBattery = ['monitor', 'batteryStatus', token, device.imei];
            const keyInfo = ['monitor', 'deviceInfo', token, device._id];
            const keyCruise = ['monitor', 'lastCruise', token, device.imei];

            const isStaleKey = (key) => {
                const st = queryClient.getQueryState(key);
                if (!st || !st.dataUpdatedAt) return true;
                return now - st.dataUpdatedAt >= STALE_MS;
            };

            const shouldRefetch = isStaleKey(keyBattery) || isStaleKey(keyInfo) || isStaleKey(keyCruise);

            if (shouldRefetch) {
                await Promise.all([
                    queryClient.refetchQueries({ queryKey: keyBattery, exact: true }),
                    queryClient.refetchQueries({ queryKey: keyInfo, exact: true }),
                    queryClient.refetchQueries({ queryKey: keyCruise, exact: true }),
                ]);
            }

            return;
        }

        setSelectedDevice(device);
        onOpenPopup?.();
        if (onDeviceSelectReset) onDeviceSelectReset(device);
    }, [token, queryClient, onDeviceSelectReset, onOpenPopup]);

    return {
        deviceList,
        expByImei,
        loadingDevices,
        selectedDevice,
        setSelectedDevice,
        selectedDeviceRef,
        searchText,
        setSearchText,
        statusFilter,
        setStatusFilter,
        expFilter,
        setExpFilter,
        filteredDevices,
        lastCruiseByImei,
        onlineCount,
        offlineCount,
        listContainerRef,
        handleSelectDevice,
    };
}
