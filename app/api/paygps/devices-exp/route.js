import { NextResponse } from 'next/server';
import { checkGeocodeRateLimit, isAllowedGeocodeOrigin } from '../../../lib/server/geocodeGuard';
import { fetchPaygpsDevicesExp, isPaygpsConfigured } from '../../../lib/server/paygpsExpClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req) {
    if (!isAllowedGeocodeOrigin(req)) {
        return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
    }

    const limitCheck = checkGeocodeRateLimit(req);
    if (!limitCheck.allowed) {
        return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const authHeader = req.headers.get('authorization') || '';
    if (!authHeader.startsWith('Bearer ') || authHeader.length <= 7) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const { searchParams } = new URL(req.url);
        const requestedLimit = Number(searchParams.get('limit')) || 200000;
        const limit = Math.max(1, Math.min(requestedLimit, 200000));

        const result = await fetchPaygpsDevicesExp({ limit });

        if (!result.configured) {
            return NextResponse.json(
                { configured: false, code: 'PAYGPS_UNCONFIGURED', devices: [] },
                { status: 503 }
            );
        }

        return NextResponse.json(
            {
                configured: true,
                total: result.total,
                devices: result.devices,
            },
            {
                headers: {
                    'Cache-Control': 'no-store, max-age=0',
                },
            }
        );
    } catch (err) {
        console.error('[api/paygps/devices-exp] error:', err?.message || err);
        return NextResponse.json(
            {
                configured: isPaygpsConfigured(),
                error: err?.message || 'Failed to load paygps expirations',
                devices: [],
            },
            { status: 502 }
        );
    }
}
