'use client';

import { useMemo } from 'react';
import useSWR from 'swr';
import {
    useMasterDeviceCategories,
    useMasterVehicleCategories,
    useMasterUserOptions,
} from '../useMasterData';
import { getSharedPaygpsExpMap } from '../../lib/api/paygps';
import { useAuthStore } from '../../stores/authStore';
import { applyManageDevicesExpiration } from '../../util/manageDevices/manageDeviceExpFilter';

export function useManageDevicesData({
    currentPage,
    pageSize,
    filters,
    getDevices,
    loadOptions = true,
}) {
    const expFilter = filters?.expFilter || 'all';
    const isExpFiltered = expFilter !== 'all';

    const apiFilters = useMemo(() => {
        const { expFilter: _ignored, ...rest } = filters || {};
        return rest;
    }, [filters]);

    const listParams = useMemo(
        () => ({
            page: isExpFiltered ? 1 : currentPage,
            limit: isExpFiltered ? 200000 : pageSize,
            ...apiFilters,
        }),
        [isExpFiltered, currentPage, pageSize, apiFilters],
    );

    const devicesKey = ['devices', listParams];
    const devicesFetcher = async ([, params]) => getDevices(params);

    const {
        data: devicesRes,
        isLoading: devicesLoading,
        isValidating: devicesValidating,
        mutate: mutateDevices,
    } = useSWR(devicesKey, devicesFetcher, {
        keepPreviousData: true,
        revalidateOnFocus: false,
        dedupingInterval: 10_000,
    });

    const accessToken = useAuthStore((s) => s.accessToken);
    const { data: paygpsExpRes, mutate: mutateExp } = useSWR(
        accessToken ? ['shared-paygps-exp-map', accessToken] : null,
        () => getSharedPaygpsExpMap(),
        {
            revalidateOnFocus: false,
            dedupingInterval: 60_000,
        },
    );

    const expByImei = useMemo(() => paygpsExpRes?.map || {}, [paygpsExpRes]);

    const { devices, total } = useMemo(
        () =>
            applyManageDevicesExpiration({
                rawDevices: devicesRes?.devices || [],
                expByImei,
                expFilter,
                currentPage,
                pageSize,
                apiTotal: devicesRes?.total ?? devicesRes?.pagination?.total ?? 0,
            }),
        [devicesRes, expByImei, expFilter, currentPage, pageSize],
    );

    // Master Data (Chỉ fetch khi loadOptions = true để ưu tiên render bảng trước)
    const { deviceCategories, dcLoading, mutateDeviceCategories } = useMasterDeviceCategories(loadOptions);
    const { vehicleCategories, vcLoading, mutateVehicleCategories } = useMasterVehicleCategories(loadOptions);
    const { userOptions, usersLoading, mutateUserOptions } = useMasterUserOptions(loadOptions);

    // Opening modals does NOT need network prefetch - options are already cached in RAM
    const noop = () => Promise.resolve();

    const refreshOptions = async () => {
        return Promise.allSettled([
            mutateDeviceCategories?.(true),
            mutateVehicleCategories?.(true),
            mutateUserOptions?.(true),
            mutateExp?.(() => getSharedPaygpsExpMap({ force: true }), { revalidate: false }),
        ]);
    };

    return {
        listParams,
        devices,
        total,
        expByImei,
        devicesLoading,
        devicesValidating,
        mutateDevices,

        deviceCategories,
        vehicleCategories,
        userOptions,
        dcLoading,
        vcLoading,
        usersLoading,

        prefetchOptions: noop,
        refreshOptions,
    };
}
