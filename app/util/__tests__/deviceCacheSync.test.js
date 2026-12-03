import {
    getCachedDevices,
    setCachedDevices,
    addOrUpdateDeviceInCache,
    removeDeviceFromCache,
    clearDeviceCache,
} from '../deviceCache';

describe('deviceCache CRUD sync', () => {
    beforeEach(() => {
        const store = new Map();
        global.window = {};
        global.localStorage = {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => store.set(k, String(v)),
            removeItem: (k) => store.delete(k),
        };
        clearDeviceCache();
    });

    afterEach(() => {
        clearDeviceCache();
        delete global.localStorage;
        delete global.window;
    });

    test('adds, updates, and removes devices cleanly including last item removal', () => {
        setCachedDevices([{ _id: '1', imei: '111', license_plate: '50A-111' }]);
        addOrUpdateDeviceInCache({ _id: '2', imei: '222', license_plate: '50A-222' });
        expect(getCachedDevices().map((d) => d._id)).toEqual(['2', '1']);

        addOrUpdateDeviceInCache({ _id: '1', license_plate: '50A-999' });
        expect(getCachedDevices().find((d) => d._id === '1').license_plate).toBe('50A-999');

        removeDeviceFromCache('1');
        expect(getCachedDevices().map((d) => d._id)).toEqual(['2']);

        removeDeviceFromCache('2');
        expect(getCachedDevices()).toEqual([]);
    });

    test('re-reads localStorage when cache timestamp changes from another source', () => {
        setCachedDevices([{ _id: '1', imei: '111', license_plate: '50A-111' }]);
        global.localStorage.setItem(
            'iky_devices_cache_v1',
            JSON.stringify([{ _id: '1', imei: '111', license_plate: '50A-UPDATED' }]),
        );
        global.localStorage.setItem('iky_devices_ts_v1', 'external-ts-999');

        expect(getCachedDevices()[0].license_plate).toBe('50A-UPDATED');
    });
});
