import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // ESLint is not configured for this workspace package yet; skip it during
  // `next build` so the build never blocks on an interactive "install eslint?" prompt.
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
