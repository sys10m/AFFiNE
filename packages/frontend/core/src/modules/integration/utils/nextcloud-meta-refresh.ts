import type { NextcloudFileRef } from '../types/nextcloud';

export const NEXTCLOUD_META_TTL_MS = 60_000;
export const NEXTCLOUD_META_MISSING_TTL_MS = 30_000;
export const NEXTCLOUD_META_MAX_CONCURRENT = 4;

export type NextcloudMetaRefreshOptions = {
  force?: boolean;
};

export type NextcloudMetaRefreshResult =
  | {
      status: 'fresh' | 'updated';
      file: NextcloudFileRef;
      changed: boolean;
    }
  | {
      status: 'missing';
      accountId: string;
      fileId: string;
    }
  | {
      status: 'error';
      accountId: string;
      fileId: string;
      error: unknown;
    };

export type NextcloudMetaFetcher = (
  accountId: string,
  fileId: string
) => Promise<NextcloudFileRef>;

type CacheEntry =
  | { kind: 'file'; file: NextcloudFileRef; fetchedAt: number }
  | { kind: 'missing'; fetchedAt: number };

export function nextcloudMetaKey(
  file: Pick<NextcloudFileRef, 'accountId' | 'fileId'>
) {
  return `${file.accountId}:${file.fileId}`;
}

export function nextcloudFileRefChanged(
  previous: NextcloudFileRef,
  next: NextcloudFileRef
) {
  return (
    previous.accountId !== next.accountId ||
    previous.fileId !== next.fileId ||
    previous.path !== next.path ||
    previous.name !== next.name ||
    previous.mime !== next.mime ||
    previous.size !== next.size ||
    previous.etag !== next.etag ||
    previous.webUrl !== next.webUrl
  );
}

export function mergeNextcloudFileRef(
  previous: NextcloudFileRef,
  next: NextcloudFileRef
): NextcloudFileRef {
  return {
    accountId: next.accountId || previous.accountId,
    fileId: next.fileId || previous.fileId,
    path: next.path,
    name: next.name,
    mime: next.mime ?? null,
    size: next.size ?? null,
    etag: next.etag ?? null,
    webUrl: next.webUrl || previous.webUrl,
  };
}

export function isNextcloudFileMissingError(error: unknown) {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const record = error as {
    status?: number;
    code?: string;
    data?: { code?: string };
    message?: string;
  };
  if (record.status === 404) {
    return true;
  }
  const code = record.data?.code ?? record.code;
  if (code === 'nextcloud_file_not_found' || code === 'not_found') {
    return true;
  }
  return (
    typeof record.message === 'string' &&
    /could not be resolved|not found/i.test(record.message)
  );
}

export class NextcloudMetaRefreshCache {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inflight = new Map<
    string,
    Promise<NextcloudMetaRefreshResult>
  >();
  private active = 0;
  private readonly waiters: Array<() => void> = [];

  constructor(
    private readonly fetchMeta: NextcloudMetaFetcher,
    private readonly options: {
      ttlMs?: number;
      missingTtlMs?: number;
      maxConcurrent?: number;
      now?: () => number;
    } = {}
  ) {}

  private now() {
    return this.options.now?.() ?? Date.now();
  }

  private ttlMs() {
    return this.options.ttlMs ?? NEXTCLOUD_META_TTL_MS;
  }

  private missingTtlMs() {
    return this.options.missingTtlMs ?? NEXTCLOUD_META_MISSING_TTL_MS;
  }

  private maxConcurrent() {
    return this.options.maxConcurrent ?? NEXTCLOUD_META_MAX_CONCURRENT;
  }

  peek(accountId: string, fileId: string) {
    return this.cache.get(nextcloudMetaKey({ accountId, fileId }));
  }

  invalidate(accountId: string, fileId: string) {
    this.cache.delete(nextcloudMetaKey({ accountId, fileId }));
  }

  clear() {
    this.cache.clear();
  }

  async refresh(
    current: NextcloudFileRef,
    options?: NextcloudMetaRefreshOptions
  ): Promise<NextcloudMetaRefreshResult> {
    const key = nextcloudMetaKey(current);
    const cached = this.cache.get(key);
    const now = this.now();

    if (!options?.force && cached) {
      if (cached.kind === 'file' && now - cached.fetchedAt < this.ttlMs()) {
        const merged = mergeNextcloudFileRef(current, cached.file);
        return {
          status: 'fresh',
          file: merged,
          changed: nextcloudFileRefChanged(current, merged),
        };
      }
      if (
        cached.kind === 'missing' &&
        now - cached.fetchedAt < this.missingTtlMs()
      ) {
        return {
          status: 'missing',
          accountId: current.accountId,
          fileId: current.fileId,
        };
      }
    }

    const pending = this.inflight.get(key);
    if (pending) {
      const result = await pending;
      if (result.status === 'fresh' || result.status === 'updated') {
        const merged = mergeNextcloudFileRef(current, result.file);
        return {
          status: result.status,
          file: merged,
          changed: nextcloudFileRefChanged(current, merged),
        };
      }
      return result;
    }

    const request = this.runRefresh(current, key);
    this.inflight.set(key, request);
    try {
      return await request;
    } finally {
      this.inflight.delete(key);
    }
  }

  async refreshMany(
    files: NextcloudFileRef[],
    options?: NextcloudMetaRefreshOptions
  ) {
    return await Promise.all(files.map(file => this.refresh(file, options)));
  }

  private async runRefresh(
    current: NextcloudFileRef,
    key: string
  ): Promise<NextcloudMetaRefreshResult> {
    await this.acquire();
    try {
      const file = await this.fetchMeta(current.accountId, current.fileId);
      const merged = mergeNextcloudFileRef(current, file);
      this.cache.set(key, {
        kind: 'file',
        file: merged,
        fetchedAt: this.now(),
      });
      const changed = nextcloudFileRefChanged(current, merged);
      return {
        status: changed ? 'updated' : 'fresh',
        file: merged,
        changed,
      };
    } catch (error) {
      if (isNextcloudFileMissingError(error)) {
        this.cache.set(key, { kind: 'missing', fetchedAt: this.now() });
        return {
          status: 'missing',
          accountId: current.accountId,
          fileId: current.fileId,
        };
      }
      return {
        status: 'error',
        accountId: current.accountId,
        fileId: current.fileId,
        error,
      };
    } finally {
      this.release();
    }
  }

  private async acquire() {
    if (this.active < this.maxConcurrent()) {
      this.active += 1;
      return;
    }
    await new Promise<void>(resolve => {
      this.waiters.push(() => {
        this.active += 1;
        resolve();
      });
    });
  }

  private release() {
    this.active = Math.max(0, this.active - 1);
    const next = this.waiters.shift();
    next?.();
  }
}
