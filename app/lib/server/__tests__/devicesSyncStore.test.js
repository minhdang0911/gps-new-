import {
    DEVICES_SYNC_DOC_ID,
    getDevicesSyncState,
    bumpDevicesSyncState,
} from '../devicesSyncStore';

describe('devicesSyncStore', () => {
    test('returns default version 0 when sync document does not exist yet', async () => {
        const collection = {
            findOne: jest.fn().mockResolvedValue(null),
        };

        const state = await getDevicesSyncState(collection);

        expect(collection.findOne).toHaveBeenCalledWith(
            { _id: DEVICES_SYNC_DOC_ID },
            { projection: { _id: 0, version: 1, senderId: 1, action: 1, updatedAt: 1 } },
        );
        expect(state).toEqual({
            configured: true,
            version: 0,
            senderId: '',
            action: '',
            updatedAt: 0,
        });
    });

    test('increments version atomically and returns updated sync metadata', async () => {
        const collection = {
            findOneAndUpdate: jest.fn().mockResolvedValue({
                version: 7,
                senderId: 'macbook-1',
                action: 'update',
                updatedAt: 1796270000000,
            }),
        };

        const state = await bumpDevicesSyncState(collection, {
            senderId: 'macbook-1',
            action: 'update',
        });

        expect(collection.findOneAndUpdate).toHaveBeenCalledWith(
            { _id: DEVICES_SYNC_DOC_ID },
            expect.objectContaining({
                $inc: { version: 1 },
                $set: expect.objectContaining({
                    senderId: 'macbook-1',
                    action: 'update',
                }),
            }),
            { upsert: true, returnDocument: 'after' },
        );
        expect(state).toEqual({
            configured: true,
            version: 7,
            senderId: 'macbook-1',
            action: 'update',
            updatedAt: 1796270000000,
        });
    });
});
