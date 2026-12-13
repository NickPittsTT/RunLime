import type { NextConfig } from 'next';

import { securityHeaders } from './security-headers';

export { securityHeaders };

const config: NextConfig = {
  transpilePackages: ['@runlime/shared', '@runlime/ui-tokens'],
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default config;
