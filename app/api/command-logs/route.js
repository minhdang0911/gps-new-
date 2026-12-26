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

const getClientIp = (req) => {
    const fwd = req.headers.get('x-forwarded-for');
    if (fwd) return fwd.split(',')[0].trim();
    return req.headers.get('x-real-ip') || 'unknown';
};

export async function POST(req) {
    try {
        const body = await req.json();
        const client = await getMongoClient();
        if (!client) {
            return NextResponse.json({ ok: false, error: 'Database not configured' }, { status: 500 });
        }

        const dbName = process.env.MONGODB_DB_NAME || 'gps_address_cache';
        const col = client.db(dbName).collection('command_logs');

        if (!globalThis.__ikyCommandLogsIndexReady) {
            globalThis.__ikyCommandLogsIndexReady = true;
            // TTL 15 ngày tự động xoá log cũ tránh phình DB
            col.createIndex({ createdAt: 1 }, { expireAfterSeconds: 15 * 24 * 60 * 60 }).catch(() => {});
            col.createIndex({ imei: 1, createdAt: -1 }).catch(() => {});
        }

        const doc = {
            username: String(body?.username || 'unknown'),
            imei: String(body?.imei || ''),
            licensePlate: String(body?.licensePlate || ''),
            action: String(body?.action || ''),
            topic: String(body?.topic || ''),
            payload: body?.payload ?? null,
            status: String(body?.status || 'sent'),
            response: String(body?.response || ''),
            ip: getClientIp(req),
            userAgent: (req.headers.get('user-agent') || '').slice(0, 200),
            createdAt: new Date(),
        };

        await col.insertOne(doc);
        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error('[command-logs POST] error:', err?.message || err);
        return NextResponse.json({ ok: false }, { status: 500 });
    }
}

export async function GET(req) {
    try {
        const authHeader = req.headers.get('authorization') || '';
        const userId = req.headers.get('x-user-id') || '';
        if (!authHeader.startsWith('Bearer ') || !userId) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Xác thực trực tiếp với backend chính (cache 5 phút trên RAM để phản hồi nhanh)
        const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
        const cache = (globalThis.__ikyAdminVerifyCache ||= new Map());
        const cacheKey = `${userId}:${authHeader.slice(-16)}`;
        const cached = cache.get(cacheKey);
        const isCachedValid = cached && Date.now() - cached.ts < 5 * 60 * 1000;

        if (isCachedValid && !cached.isAdmin) {
            return NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 });
        }

        const verifyPromise = (!isCachedValid && apiBase)
            ? fetch(`${apiBase}/user/${encodeURIComponent(userId)}`, {
                  headers: { Authorization: authHeader },
              }).then(async (uRes) => {
                  if (!uRes.ok) return { ok: false, isAdmin: false };
                  const uJson = await uRes.json();
                  const pos = uJson?.user?.position || uJson?.data?.position || uJson?.position;
                  return { ok: true, isAdmin: pos === 'administrator' };
              })
            : Promise.resolve({ ok: true, isAdmin: true });

        const [verifyRes, client] = await Promise.all([verifyPromise, getMongoClient()]);

        if (!isCachedValid && apiBase) {
            cache.set(cacheKey, { isAdmin: verifyRes.isAdmin, ts: Date.now() });
        }
        if (!verifyRes.ok) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        if (!verifyRes.isAdmin) {
            return NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const startDate = searchParams.get('startDate');
        const endDate = searchParams.get('endDate');
        const search = (searchParams.get('search') || '').trim();

        const query = {};
        if (startDate || endDate) {
            query.createdAt = {};
            if (startDate) query.createdAt.$gte = new Date(startDate);
            if (endDate) query.createdAt.$lte = new Date(endDate);
        }
        if (search) {
            const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            query.$or = [{ imei: rx }, { licensePlate: rx }, { username: rx }, { action: rx }, { ip: rx }];
        }

        if (!client) {
            return NextResponse.json({ data: [] });
        }

        const dbName = process.env.MONGODB_DB_NAME || 'gps_address_cache';
        const col = client.db(dbName).collection('command_logs');
        const logs = await col
            .find(query, { projection: { _id: 0 } })
            .sort({ createdAt: -1 })
            .limit(300)
            .toArray();

        return NextResponse.json({ data: logs });
    } catch (err) {
        console.error('[command-logs GET] error:', err?.message || err);
        return NextResponse.json({ data: [] });
    }
}
