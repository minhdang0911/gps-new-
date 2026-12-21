import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    // ✅ Tắt CSS optimization (critters có thể gây lỗi với Antd)
    experimental: {
        optimizeCss: false,
        // ✅ Tree-shake các thư viện lớn — giảm bundle đáng kể
        optimizePackageImports: [
            'antd',
            '@ant-design/icons',
            'lucide-react',
            'recharts',
            '@ant-design/charts',
            '@dnd-kit/core',
            '@dnd-kit/sortable',
            '@dnd-kit/utilities',
            'idb-keyval',
        ],
    },

    // ✅ Automatically remove console.log in production (keep error & warn for debugging)
    compiler: {
        removeConsole: process.env.NODE_ENV === 'production'
            ? { exclude: ['error', 'warn'] }
            : false,
    },

    // ✅ Next.js 16: Turbopack enabled by default
    turbopack: {},

    // ✅ Gzip/Brotli compression
    compress: true,

    // ✅ Bỏ X-Powered-By header
    poweredByHeader: false,

    // ✅ Strict mode giúp phát hiện re-render sớm
    reactStrictMode: true,

    // ✅ Tối ưu image nếu có domain ngoài
    images: {
        formats: ['image/avif', 'image/webp'],
        minimumCacheTTL: 60,
    },

    // ✅ Cache mạnh GeoJSON tĩnh & Edge-cache geocode reverse để giảm Fast Origin Transfer trên Vercel
    async headers() {
        return [
            {
                source: '/geojson/:path*',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'public, max-age=2592000, s-maxage=2592000, stale-while-revalidate=86400',
                    },
                ],
            },
            {
                source: '/api/geocode/reverse',
                headers: [
                    {
                        key: 'Cache-Control',
                        value: 'public, s-maxage=86400, stale-while-revalidate=604800',
                    },
                ],
            },
        ];
    },
};

export default nextConfig;
