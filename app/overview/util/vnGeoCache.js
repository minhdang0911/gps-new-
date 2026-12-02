const VN_GEO_URL = '/vn_geo.json';
const GEO_CACHE_NAME = 'iky-geo-cache-v1';

let memoryVnGeo = null;
let inflightVnGeoPromise = null;

export function getCachedVnGeoSync() {
    return memoryVnGeo;
}

export async function loadVnGeoJson() {
    if (memoryVnGeo) return memoryVnGeo;
    if (inflightVnGeoPromise) return inflightVnGeoPromise;

    inflightVnGeoPromise = (async () => {
        try {
            if (typeof window !== 'undefined' && 'caches' in window) {
                const cache = await window.caches.open(GEO_CACHE_NAME);
                const cachedRes = await cache.match(VN_GEO_URL);
                if (cachedRes) {
                    const data = await cachedRes.json();
                    if (data?.features?.length) {
                        memoryVnGeo = data;
                        return data;
                    }
                }

                const networkRes = await fetch(VN_GEO_URL);
                if (networkRes.ok) {
                    const cloned = networkRes.clone();
                    const data = await networkRes.json();
                    memoryVnGeo = data;
                    void cache.put(VN_GEO_URL, cloned).catch(() => {});
                    return data;
                }
            }

            const res = await fetch(VN_GEO_URL);
            const data = await res.json();
            memoryVnGeo = data;
            return data;
        } finally {
            inflightVnGeoPromise = null;
        }
    })();

    return inflightVnGeoPromise;
}
