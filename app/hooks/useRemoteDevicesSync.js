'use client';

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSWRConfig } from 'swr';
import {
    REMOTE_SYNC_CLIENT_ID,
    fetchRemoteDevicesSyncState,
    getKnownRemoteSyncVersion,
    getSyncAuthToken,
    setKnownRemoteSyncVersion,
} from '../util/remoteDevicesSync';
import { broadcastDevicesSync } from '../util/deviceCache';

const POLL_INTERVAL_MS = 4000;

export function useRemoteDevicesSync({ enabled = true } = {}) {
    const queryClient = useQueryClient();
    const { mutate: swrMutate } = useSWRConfig();
    const busyRef = useRef(false);

    useEffect(() => {
        if (!enabled || typeof window === 'undefined') return;
        if (process.env.NEXT_PUBLIC_PUSHER_KEY) return;

        const checkVersion = async () => {
            if (busyRef.current) return;
            const token = getSyncAuthToken();
            if (!token) return;

            busyRef.current = true;
            try {
                const state = await fetchRemoteDevicesSyncState(token);
                if (!state?.configured || typeof state.version !== 'number') return;

                const prev = getKnownRemoteSyncVersion();
                if (prev === null) {
                    setKnownRemoteSyncVersion(state.version);
                    return;
                }

                if (state.version > prev) {
                    setKnownRemoteSyncVersion(state.version);
                    if (state.senderId && state.senderId === REMOTE_SYNC_CLIENT_ID) return;

                    queryClient.invalidateQueries({ queryKey: ['monitor', 'devices'] });
                    queryClient.invalidateQueries({ queryKey: ['monitor', 'deviceInfo'] });
                    swrMutate((key) => Array.isArray(key) && key[0] === 'devices');
                    broadcastDevicesSync({ type: 'remote-sync', version: state.version, action: state.action });
                }
            } finally {
                busyRef.current = false;
            }
        };

        checkVersion();

        const intervalId = setInterval(() => {
            if (document.visibilityState === 'visible') {
                checkVersion();
            }
        }, POLL_INTERVAL_MS);

        const onWake = () => {
            if (document.visibilityState === 'visible') checkVersion();
        };

        window.addEventListener('focus', onWake);
        document.addEventListener('visibilitychange', onWake);

        return () => {
            clearInterval(intervalId);
            window.removeEventListener('focus', onWake);
            document.removeEventListener('visibilitychange', onWake);
        };
    }, [enabled, queryClient, swrMutate]);
}
