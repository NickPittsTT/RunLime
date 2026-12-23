import type { NextConfig } from 'next';

import { securityHeaders } from './security-headers';

export { securityHeaders };

const config: NextConfig = {
  transpilePackages: ['@runlime/shared', '@runlime/ui-tokens'],
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // The emergency link's page: never in a search engine, a cache or a referrer.
      { source: '/where', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }, { key: 'Referrer-Policy', value: 'no-referrer' }] },
    ];
  },
};

export default config;
