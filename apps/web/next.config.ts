import type { NextConfig } from 'next';

// No script-src yet: Next.js puts inline scripts in the prerendered pages, and
// allowing them needs a nonce per request, which would end prerendering.
const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  // ESLint is not configured for this workspace package yet; skip it during
  // `next build` so the build never blocks on an interactive "install eslint?" prompt.
  eslint: {
    ignoreDuringBuilds: true,
  },
  poweredByHeader: false,
  headers: () => Promise.resolve([{ source: '/:path*', headers: SECURITY_HEADERS }]),
};

export default nextConfig;
