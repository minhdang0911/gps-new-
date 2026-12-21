import { NextResponse } from 'next/server';
import { MongoClient } from 'mongodb';
import crypto from 'crypto';

const getMongoClient = async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) return null;
    if (!globalThis.__ikyMongoClientPromise) {
        const client = new MongoClient(uri);
        globalThis.__ikyMongoClientPromise = client.connect().catch((err) => {
            globalThis.__ikyMongoClientPromise = null;
            throw err;
        });
    }
    return globalThis.__ikyMongoClientPromise;
};

export async function POST(req) {
    try {
        const body = await req.json();
        const { imei, licensePlate, driver, firmware, vehicleType, deviceType, odo, lat, lon, address, speed, battery, updatedAt, ttlMinutes, ttlHours = 24 } = body || {};
        if (!imei) {
            return NextResponse.json({ error: 'Missing imei' }, { status: 400 });
        }

        const client = await getMongoClient();
        if (!client) {
            return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
        }

        const dbName = process.env.MONGODB_DB_NAME || 'gps_address_cache';
        const col = client.db(dbName).collection('vehicle_share_links');

        if (!globalThis.__ikyShareLinkIndexReady) {
            globalThis.__ikyShareLinkIndexReady = true;
            col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
            col.createIndex({ token: 1 }, { unique: true }).catch(() => {});
        }

        const token = crypto.randomBytes(6).toString('hex');
        const mins = ttlMinutes != null
            ? Math.min(10080, Math.max(1, Number(ttlMinutes) || 60))
            : Math.min(10080, Math.max(1, (Number(ttlHours) || 24) * 60));
        const expiresAt = new Date(Date.now() + mins * 60 * 1000);

        await col.insertOne({
            token,
            imei: String(imei),
            licensePlate: licensePlate || '',
            driver: driver || '',
            firmware: firmware || '',
            vehicleType: vehicleType || '',
            deviceType: deviceType || '',
            odo: odo ?? null,
            lat: lat ?? null,
            lon: lon ?? null,
            address: address || '',
            speed: speed ?? 0,
            battery: battery ?? null,
            updatedAt: updatedAt || null,
            createdAt: new Date(),
            expiresAt,
        });

        return NextResponse.json({ token, expiresAt: expiresAt.toISOString() });
    } catch (err) {
        console.error('[share-link POST] error:', err?.message || err);
        return NextResponse.json({ error: 'Failed to create share link' }, { status: 500 });
    }
}

export async function GET(req) {
    try {
        const { searchParams } = new URL(req.url);
        const token = searchParams.get('token');
        if (!token) {
            return NextResponse.json({ error: 'Missing token' }, { status: 400 });
        }

        const client = await getMongoClient();
        if (!client) {
            return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
        }

        const dbName = process.env.MONGODB_DB_NAME || 'gps_address_cache';
        const col = client.db(dbName).collection('vehicle_share_links');
        const doc = await col.findOne(
            { token, expiresAt: { $gt: new Date() } },
            { projection: { _id: 0 } }
        );

        if (!doc) {
            return NextResponse.json({ error: 'Link expired or not found' }, { status: 404 });
        }

        return NextResponse.json({ data: doc });
    } catch (err) {
        console.error('[share-link GET] error:', err?.message || err);
        return NextResponse.json({ error: 'Failed to load share link' }, { status: 500 });
    }
}
