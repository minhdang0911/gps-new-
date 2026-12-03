export const DEVICES_SYNC_DOC_ID = 'devices_list_v1';

export async function getDevicesSyncState(collection) {
    if (!collection) return { configured: false, version: 0, senderId: '', action: '', updatedAt: 0 };
    const doc = await collection.findOne(
        { _id: DEVICES_SYNC_DOC_ID },
        { projection: { _id: 0, version: 1, senderId: 1, action: 1, updatedAt: 1 } },
    );
    return {
        configured: true,
        version: Number(doc?.version) || 0,
        senderId: doc?.senderId || '',
        action: doc?.action || '',
        updatedAt: Number(doc?.updatedAt) || 0,
    };
}

export async function bumpDevicesSyncState(collection, { senderId = '', action = 'update' } = {}) {
    if (!collection) return { configured: false, version: 0, senderId: '', action: '', updatedAt: 0 };
    const now = Date.now();
    const res = await collection.findOneAndUpdate(
        { _id: DEVICES_SYNC_DOC_ID },
        {
            $inc: { version: 1 },
            $set: {
                senderId: String(senderId || '').slice(0, 80),
                action: String(action || 'update').slice(0, 32),
                updatedAt: now,
            },
        },
        { upsert: true, returnDocument: 'after' },
    );
    const doc = res?.value ?? res;
    return {
        configured: true,
        version: Number(doc?.version) || 1,
        senderId: doc?.senderId || '',
        action: doc?.action || action,
        updatedAt: Number(doc?.updatedAt) || now,
    };
}
