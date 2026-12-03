import { drawIndividualDevicePins } from '../../components/MapPinDrawer';

function createMockLeaflet() {
    const addedLayers = [];
    const layer = {
        clearLayers: jest.fn(),
        addLayer: jest.fn((m) => addedLayers.push(m)),
    };
    const makeMarkerStub = (kind, coords, opts) => ({
        kind,
        coords,
        opts,
        bindTooltip: jest.fn(),
        on: jest.fn(),
    });
    const L = {
        canvas: jest.fn((opts) => ({ _isCanvas: true, opts })),
        circleMarker: jest.fn((coords, opts) => makeMarkerStub('circleMarker', coords, opts)),
        marker: jest.fn((coords, opts) => makeMarkerStub('marker', coords, opts)),
        divIcon: jest.fn((opts) => opts),
    };
    return { L, layer, addedLayers };
}

function makeDevices(count) {
    const devices = [];
    const cruiseByImei = {};
    for (let i = 0; i < count; i++) {
        const imei = `860000${i}`;
        devices.push({ imei, license_plate: `50A-${i}` });
        cruiseByImei[imei] = {
            lat: 10.77 + (i % 20) * 0.001,
            lon: 106.69 + Math.floor(i / 20) * 0.001,
            updatedAt: new Date().toISOString(),
        };
    }
    return { devices, cruiseByImei };
}

describe('drawIndividualDevicePins scale handling', () => {
    test('uses SVG L.marker for small subsets (<= 400)', () => {
        const { L, layer } = createMockLeaflet();
        const { devices, cruiseByImei } = makeDevices(50);

        const bounds = drawIndividualDevicePins(L, layer, devices, cruiseByImei, jest.fn());

        expect(bounds).toHaveLength(50);
        expect(L.marker).toHaveBeenCalledTimes(50);
        expect(L.circleMarker).not.toHaveBeenCalled();
        expect(L.canvas).not.toHaveBeenCalled();
    });

    test('switches to shared Canvas circleMarker when device count exceeds 400', () => {
        const { L, layer } = createMockLeaflet();
        const { devices, cruiseByImei } = makeDevices(450);

        const bounds = drawIndividualDevicePins(L, layer, devices, cruiseByImei, jest.fn());

        expect(bounds).toHaveLength(450);
        expect(L.canvas).toHaveBeenCalledTimes(1);
        expect(L.circleMarker).toHaveBeenCalledTimes(450);
        expect(L.marker).not.toHaveBeenCalled();
    });
});
