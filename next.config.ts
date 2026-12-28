import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Content Security Policy. Everything the game loads is same-origin (fonts are bundled, no CDN,
 * no third-party analytics). 'unsafe-inline' for scripts is required by the Next.js App Router
 * bootstrap without a per-request nonce; 'unsafe-eval' is only needed by the dev server, so the
 * policy is applied to production builds only.
 */
/** Sites allowed to frame the hosted version, e.g. EMBED_ORIGINS="https://example.com https://www.example.com" (docs/INTEGRATION.md). */
const embedOrigins = (process.env.EMBED_ORIGINS ?? "").split(/\s+/).filter((o) => /^https:\/\/[\w.-]+(:\d+)?$/.test(o));

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  `frame-ancestors ${embedOrigins.length ? `'self' ${embedOrigins.join(" ")}` : "'none'"}`,
].join("; ");

const securityHeaders = [
  ...(isProd ? [{ key: "Content-Security-Policy", value: csp }] : []),
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Older browsers only know this header, which cannot name an address: it stays unless framing was opened on purpose.
  ...(embedOrigins.length ? [] : [{ key: "X-Frame-Options", value: "DENY" }]),
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // API responses are never cached by browsers or shared proxies.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        // The service worker must always be fresh, or an old one could pin an old build.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
