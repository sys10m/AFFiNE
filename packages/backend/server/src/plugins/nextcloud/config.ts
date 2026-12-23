import { z } from 'zod';

import { defineModuleConfig } from '../../base';

export interface NextcloudConfig {
  enabled: boolean;
  allowInsecureHttp: boolean;
  allowedHosts: string[];
  blockPrivateNetwork: boolean;
  requestTimeoutMs: number;
  maxRedirects: number;
}

declare global {
  interface AppConfigSchema {
    nextcloud: {
      enabled: boolean;
      allowInsecureHttp: boolean;
      allowedHosts: ConfigItem<string[]>;
      blockPrivateNetwork: boolean;
      requestTimeoutMs: number;
      maxRedirects: number;
    };
  }
}

defineModuleConfig('nextcloud', {
  enabled: {
    desc: 'Enable Nextcloud integration.',
    default: true,
  },
  allowInsecureHttp: {
    desc: 'Allow http Nextcloud servers. Intended for local development only.',
    default: false,
  },
  allowedHosts: {
    desc: 'Allowlist of Nextcloud hosts. Empty means any host that passes SSRF checks.',
    default: [] as string[],
    shape: z.array(z.string()),
  },
  blockPrivateNetwork: {
    desc: 'Block Nextcloud hosts that resolve to private networks.',
    default: true,
  },
  requestTimeoutMs: {
    desc: 'Timeout for Nextcloud HTTP requests.',
    default: 15_000,
  },
  maxRedirects: {
    desc: 'Maximum redirects to follow for Nextcloud HTTP requests.',
    default: 5,
  },
});
