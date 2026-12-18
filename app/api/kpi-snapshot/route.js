import { NextResponse } from 'next/server';
import { MongoClient } from 'mongodb';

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

const getVnDateStr = (offsetDays = 0) => {
    const d = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(d);
};

export async function POST(req) {
    try {
        const body = await req.json();
        const scope = String(body?.scope || 'global');
        const total = Number(body?.total || 0);
        const online = Number(body?.online || 0);
        const offline = Number(body?.offline || 0);
        const expired = Number(body?.expired || 0);
        const soon = Number(body?.soon || 0);

        const client = await getMongoClient();
        if (!client) {
            return NextResponse.json({ yesterday: null });
        }

        const dbName = process.env.MONGODB_DB_NAME || 'gps_address_cache';
        const col = client.db(dbName).collection('daily_kpi_snapshots');

        if (!globalThis.__ikyKpiIndexReady) {
            globalThis.__ikyKpiIndexReady = true;
            col.createIndex({ updatedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }).catch(() => {});
            col.createIndex({ date: 1, scope: 1 }, { unique: true }).catch(() => {});
        }

        const today = getVnDateStr(0);
        const yesterday = getVnDateStr(-1);

        await col.updateOne(
            { date: today, scope },
            {
                $set: {
                    date: today,
                    scope,
                    total,
                    online,
                    offline,
                    expired,
                    soon,
                    updatedAt: new Date(),
                },
            },
            { upsert: true }
        );

        const prev = await col.findOne(
            { date: yesterday, scope },
            { projection: { _id: 0, date: 1, total: 1, online: 1, offline: 1, expired: 1, soon: 1 } }
        );

        return NextResponse.json({ yesterday: prev || null });
    } catch (err) {
        console.error('[kpi-snapshot] error:', err?.message || err);
        return NextResponse.json({ yesterday: null });
    }
}
