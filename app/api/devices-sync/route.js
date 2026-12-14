import { NextResponse } from 'next/server';
import { getDevicesSyncCollection, isMongoConfigured } from '../../lib/server/mongodb';
import { getDevicesSyncState, bumpDevicesSyncState } from '../../lib/server/devicesSyncStore';
import { checkGeocodeRateLimit, isAllowedGeocodeOrigin } from '../../lib/server/geocodeGuard';
import { triggerDevicesUpdated } from '../../lib/pusherServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, max-age=0' };

function hasBearerAuth(req) {
    const authHeader = req.headers.get('authorization') || '';
    return authHeader.startsWith('Bearer ') && authHeader.length > 7;
}

export async function GET(req) {
    if (!isAllowedGeocodeOrigin(req)) {
        return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
    }
    if (!hasBearerAuth(req)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isMongoConfigured()) {
        const body = await req.json().catch(() => ({}));
        await triggerDevicesUpdated({ action: body?.action || 'sync' });
        return NextResponse.json({ configured: false, version: 0 }, { headers: NO_STORE_HEADERS });
    }

    try {
        const collection = await getDevicesSyncCollection();
        const state = await getDevicesSyncState(collection);
        return NextResponse.json(state, { headers: NO_STORE_HEADERS });
    } catch {
        return NextResponse.json({ configured: false, version: 0 }, { status: 500, headers: NO_STORE_HEADERS });
    }
}

export async function POST(req) {
    if (!isAllowedGeocodeOrigin(req)) {
        return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
    }
    if (!hasBearerAuth(req)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const limitCheck = checkGeocodeRateLimit(req);
    if (!limitCheck.allowed) {
        return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }
    if (!isMongoConfigured()) {
        const body = await req.json().catch(() => ({}));
        await triggerDevicesUpdated({ action: body?.action || 'sync' });
        return NextResponse.json({ configured: false, version: 0 }, { headers: NO_STORE_HEADERS });
    }

    try {
        const body = await req.json().catch(() => ({}));
        const collection = await getDevicesSyncCollection();
        const state = await bumpDevicesSyncState(collection, {
            senderId: body?.senderId,
            action: body?.action,
        });
        await triggerDevicesUpdated({ action: body?.action, version: state?.version });
        return NextResponse.json(state, { headers: NO_STORE_HEADERS });
    } catch {
        return NextResponse.json({ configured: false, version: 0 }, { status: 500, headers: NO_STORE_HEADERS });
    }
}
