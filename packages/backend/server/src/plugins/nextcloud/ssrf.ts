import { GraphqlBadRequest, safeFetch, SsrfBlockedError } from '../../base';
type NextcloudRequestConfig = {
  allowInsecureHttp?: boolean;
  allowedHosts?: string[];
  blockPrivateNetwork?: boolean;
  requestTimeoutMs?: number;
  maxRedirects?: number;
};

const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_REDIRECTS = 5;
const DEFAULT_MAX_RESPONSE_BYTES = 50 * 1024 * 1024;
const NEXTCLOUD_SAFE_FETCH_HEADERS = [
  'authorization',
  'content-type',
  'depth',
  'overwrite',
];

const isAllowedHost = (host: string, allowedHosts: string[]) => {
  const normalizedHost = host.toLowerCase();
  return allowedHosts.some(entry => {
    const normalized = entry.toLowerCase();
    if (!normalized) {
      return false;
    }
    if (normalized.startsWith('*.')) {
      const suffix = normalized.slice(2);
      return normalizedHost === suffix || normalizedHost.endsWith(`.${suffix}`);
    }
    return (
      normalizedHost === normalized || normalizedHost.endsWith(`.${normalized}`)
    );
  });
};

export class NextcloudRequestPolicy {
  constructor(private readonly config: NextcloudRequestConfig) {}

  get allowInsecureHttp() {
    return this.config.allowInsecureHttp ?? false;
  }

  get allowedHosts() {
    return this.config.allowedHosts ?? [];
  }

  get blockPrivateNetwork() {
    return this.config.blockPrivateNetwork ?? true;
  }

  get timeoutMs() {
    return this.config.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  }

  get maxRedirects() {
    return this.config.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  }

  async fetch(url: string, init: RequestInit): Promise<Response> {
    await this.assertAllowedUrl(url);

    try {
      return await safeFetch(url, init, {
        timeoutMs: this.timeoutMs,
        maxRedirects: this.maxRedirects,
        maxBytes: DEFAULT_MAX_RESPONSE_BYTES,
        allowedHeaders: NEXTCLOUD_SAFE_FETCH_HEADERS,
        allowedHosts: this.allowedHosts,
        allowHttp: this.allowInsecureHttp,
        allowPrivateTargetOrigin: !this.blockPrivateNetwork,
      });
    } catch (error) {
      const ssrfError = this.toGraphqlSsrfError(error);
      if (ssrfError) throw ssrfError;
      throw error;
    }
  }

  async assertAllowedUrl(urlValue: string) {
    let url: URL;
    try {
      url = new URL(urlValue);
    } catch {
      throw new GraphqlBadRequest({
        code: 'nextcloud_invalid_url',
        message: 'Nextcloud URL is invalid.',
      });
    }

    if (
      url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && this.allowInsecureHttp)
    ) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_insecure_url',
        message: 'Nextcloud URL must use https.',
      });
    }

    const hostname = url.hostname.toLowerCase();
    if (
      this.allowedHosts.length &&
      !isAllowedHost(hostname, this.allowedHosts)
    ) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_host_blocked',
        message: 'Nextcloud host is not allowed.',
      });
    }
  }

  private toGraphqlSsrfError(error: unknown) {
    if (!(error instanceof SsrfBlockedError)) {
      return null;
    }

    const reason = String(error.data?.reason ?? '');

    if (reason === 'blocked_ip') {
      return new GraphqlBadRequest({
        code: 'nextcloud_private_network',
        message: 'Nextcloud host is in a private network.',
      });
    }

    if (reason === 'unresolvable_hostname') {
      return new GraphqlBadRequest({
        code: 'nextcloud_dns_failed',
        message: 'Unable to resolve Nextcloud host.',
      });
    }

    if (reason === 'disallowed_protocol') {
      return new GraphqlBadRequest({
        code: 'nextcloud_insecure_url',
        message: 'Nextcloud URL must use https.',
      });
    }

    if (reason === 'too_many_redirects') {
      return new GraphqlBadRequest({
        code: 'nextcloud_max_redirects',
        message: 'Nextcloud request exceeded redirect limit.',
      });
    }

    if (reason === 'host_not_allowed') {
      return new GraphqlBadRequest({
        code: 'nextcloud_host_blocked',
        message: 'Nextcloud host is not allowed.',
      });
    }

    if (
      reason === 'invalid_url' ||
      reason === 'blocked_hostname' ||
      reason === 'url_has_credentials'
    ) {
      return new GraphqlBadRequest({
        code: 'nextcloud_invalid_url',
        message: 'Nextcloud URL is invalid.',
      });
    }

    return null;
  }
}
