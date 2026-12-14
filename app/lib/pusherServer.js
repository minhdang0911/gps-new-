import Pusher from 'pusher';

let pusherInstance = null;

export function getPusherServer() {
    const appId = process.env.PUSHER_APP_ID;
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const secret = process.env.PUSHER_SECRET;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'ap1';

    if (!appId || !key || !secret) return null;

    if (!pusherInstance) {
        pusherInstance = new Pusher({
            appId,
            key,
            secret,
            cluster,
            useTLS: true,
        });
    }
    return pusherInstance;
}

export async function triggerDevicesUpdated(payload = {}) {
    try {
        const pusher = getPusherServer();
        if (!pusher) return false;
        await pusher.trigger('devices-channel', 'devices-updated', {
            updatedAt: Date.now(),
            ...payload,
        });
        return true;
    } catch (err) {
        console.error('[Pusher trigger error]:', err?.message || err);
        return false;
    }
}
