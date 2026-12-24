const configuredR2Url =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ??
  'https://assets.navisha.cloud'
const r2PublicOrigin = (() => {
  try {
    return new URL(configuredR2Url).origin
  } catch {
    return 'https://assets.navisha.cloud'
  }
})()

// The API origin the browser calls: localhost in development and E2E, the API
// subdomain in production. Derived from the build-time API URL so production
// never allows http://localhost.
const apiOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? '').origin
  } catch {
    return ''
  }
})()

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable React StrictMode in development — it double-mounts components
  // which causes LLM mutations (summary, generate) to fire multiple times
  // on a single user click.
  reactStrictMode: false,
  // Enable standalone output for Docker deployment
  // This produces a self-contained build in .next/standalone
  output: 'standalone',
  // Do NOT ignore TypeScript errors — the codebase has clean types.
  // Build should fail if a type error slips through.
  typescript: {
    ignoreBuildErrors: false,
  },
  // Trip tabs were reorganized in D3 (Itinerary · Map · Bookings · Budget ·
  // Summary). Keep old bookmarks and shared links working.
  async redirects() {
    return [
      { source: '/trips/:id/overview', destination: '/trips/:id', permanent: true },
      { source: '/trips/:id/transport', destination: '/trips/:id/bookings', permanent: true },
      { source: '/trips/:id/stay', destination: '/trips/:id/bookings', permanent: true },
      // Editing now happens in a sheet from the trip header menu.
      { source: '/trips/:id/edit', destination: '/trips/:id', permanent: false },
    ];
  },
  // Security headers for all routes
  async headers() {
    const isProduction = process.env.NODE_ENV === 'production';

    return [
      {
        // Long-term immutable cache for hashed static chunks.
        // iOS Safari honors cache directives strictly — without this it
        // re-downloads every JS chunk on each navigation (the iPhone-slow bug).
        // Must be defined BEFORE the catch-all `/(.*)` so it takes precedence.
        source: '/_next/static/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: isProduction
              ? 'public, max-age=31536000, immutable'
              : 'no-store, no-cache, must-revalidate',
          },
        ],
      },
      {
        // Pages (not files or API routes). Next.js lets a CDN keep prerendered pages
        // for a year, so visitors kept getting the old page after a deploy.
        source: '/((?!_next/|api/|.*\\.).*)',
        headers: [{ key: 'Cache-Control', value: 'private, no-cache' }],
      },
      {
        // Catch-all security headers. API routes and files own their cache policy.
        source: '/((?!_next/static/).*)',
        headers: [
          // Prevent MIME type sniffing
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Prevent clickjacking by blocking all framing
          { key: 'X-Frame-Options', value: 'DENY' },
          // Limit referrer information on cross-origin requests
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Content-Security-Policy: restrict script/style/font sources.
          // 'unsafe-inline' and 'unsafe-eval' are required by Next.js's
          // development mode and the Google Maps JS API loader.
          // In production, consider using a nonce-based approach via _document.tsx.
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://maps.googleapis.com https://*.gstatic.com https://static.cloudflareinsights.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              `img-src 'self' data: blob: ${r2PublicOrigin} https://*.googleusercontent.com https://maps.googleapis.com https://*.gstatic.com https://*.google.com https://lh3.googleusercontent.com`,
              `connect-src 'self' data: blob: ${apiOrigin} https://*.navisha.cloud https://maps.googleapis.com https://*.googleapis.com https://*.gstatic.com https://*.google.com https://cloudflareinsights.com https://tiles.openfreemap.org`,
              // MapLibre spawns its tile worker from a blob: URL. Without an
              // explicit worker-src, the script-src fallback blocks it and
              // vector tiles never load.
              "worker-src 'self' blob:",
              "frame-src 'self' https://accounts.google.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              // Report CSP violations for monitoring (optional endpoint)
              process.env.CSP_REPORT_URI
                ? `report-uri ${process.env.CSP_REPORT_URI}`
                : "",
            ].filter(Boolean).join('; '),
          },
          // 0 disables the legacy XSS auditor, which could itself be abused;
          // modern browsers removed it and the CSP above is the real protection.
          { key: 'X-XSS-Protection', value: '0' },
          // HTTP Strict-Transport-Security (HSTS) — 2 years, include subdomains
          // Set only in production; omit in dev (localhost is HTTP)
          ...(process.env.NODE_ENV === 'production'
            ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]
            : []),
          // Restrict which browser features can be used
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          // Prevent cross-origin leaks via window.opener
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          // Prevent cross-origin resource embedding
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
        ],
      },
    ]
  },
};

export default nextConfig;
