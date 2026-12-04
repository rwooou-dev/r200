import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // روابط الموقع الحالية تستخدم /en/ بشرطة في النهاية — نحافظ عليها كما هي
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  async rewrites() {
    return {
      beforeFiles: [
        // الموقع الثابت الحالي يُقدَّم كما هو من مجلد public دون أي تعديل
        { source: "/", destination: "/index.html" },
        { source: "/en", destination: "/en/index.html" },
        { source: "/en/", destination: "/en/index.html" },
        { source: "/en/request/", destination: "/en/request" },
        { source: "/request/", destination: "/request" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/assets/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, must-revalidate" }] },
      // لوحة الإدارة وواجهات البرمجة: لا تظهر في محركات البحث ولا تُخزَّن مؤقتاً
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
      { source: "/admin", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }, { key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
