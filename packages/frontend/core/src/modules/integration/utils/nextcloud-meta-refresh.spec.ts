import { describe, expect, test, vi } from 'vitest';

import type { NextcloudFileRef } from '../types/nextcloud';
import {
  isNextcloudFileMissingError,
  nextcloudFileRefChanged,
  NextcloudMetaRefreshCache,
} from './nextcloud-meta-refresh';

const file: NextcloudFileRef = {
  accountId: 'acc-1',
  fileId: '42',
  path: '/AFFiNE/notes.md',
  name: 'notes.md',
  mime: 'text/markdown',
  size: 128,
  etag: '"etag"',
  webUrl: 'https://cloud.example.com/f/42',
};

describe('NextcloudMetaRefreshCache', () => {
  test('detects renamed or moved metadata and skips unchanged writes', async () => {
    const fetchMeta = vi.fn(async () => ({
      ...file,
      name: 'renamed.md',
      path: '/AFFiNE/archive/renamed.md',
      etag: '"etag-2"',
    }));
    const cache = new NextcloudMetaRefreshCache(fetchMeta);

    const updated = await cache.refresh(file);
    expect(updated.status).toBe('updated');
    if (updated.status === 'updated') {
      expect(updated.changed).toBe(true);
      expect(updated.file.name).toBe('renamed.md');
      expect(updated.file.path).toBe('/AFFiNE/archive/renamed.md');
    }

    const unchanged = await cache.refresh({
      ...file,
      name: 'renamed.md',
      path: '/AFFiNE/archive/renamed.md',
      etag: '"etag-2"',
    });
    expect(unchanged.status).toBe('fresh');
    if (unchanged.status === 'fresh') {
      expect(unchanged.changed).toBe(false);
    }
    expect(fetchMeta).toHaveBeenCalledTimes(1);
  });

  test('deduplicates concurrent refreshes for the same file id', async () => {
    let resolveFetch: ((value: NextcloudFileRef) => void) | undefined;
    const fetchMeta = vi.fn(
      () =>
        new Promise<NextcloudFileRef>(resolve => {
          resolveFetch = resolve;
        })
    );
    const cache = new NextcloudMetaRefreshCache(fetchMeta);
    const first = cache.refresh(file);
    const second = cache.refresh(file);
    await vi.waitFor(() => {
      expect(resolveFetch).toBeTypeOf('function');
    });
    resolveFetch?.(file);
    const [a, b] = await Promise.all([first, second]);
    expect(fetchMeta).toHaveBeenCalledTimes(1);
    expect(a.status).toBe('fresh');
    expect(b.status).toBe('fresh');
  });

  test('honors TTL unless a forced refresh is requested', async () => {
    let now = 1_000;
    const fetchMeta = vi.fn(async () => file);
    const cache = new NextcloudMetaRefreshCache(fetchMeta, {
      ttlMs: 50,
      now: () => now,
    });

    await cache.refresh(file);
    now = 1_020;
    await cache.refresh(file);
    expect(fetchMeta).toHaveBeenCalledTimes(1);

    await cache.refresh(file, { force: true });
    expect(fetchMeta).toHaveBeenCalledTimes(2);

    now = 1_100;
    await cache.refresh(file);
    expect(fetchMeta).toHaveBeenCalledTimes(3);
  });

  test('rate-limits concurrent refreshes across different files', async () => {
    let active = 0;
    let maxActive = 0;
    const fetchMeta = vi.fn(async (_accountId: string, fileId: string) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise(resolve => setTimeout(resolve, 20));
      active -= 1;
      return { ...file, fileId };
    });
    const cache = new NextcloudMetaRefreshCache(fetchMeta, {
      maxConcurrent: 2,
    });
    await cache.refreshMany(
      ['1', '2', '3', '4'].map(fileId => ({ ...file, fileId }))
    );
    expect(maxActive).toBeLessThanOrEqual(2);
    expect(fetchMeta).toHaveBeenCalledTimes(4);
  });

  test('treats 404 and missing-file errors as a graceful missing state', async () => {
    const fetchMeta = vi.fn(async () => {
      throw { status: 404, data: { code: 'nextcloud_file_not_found' } };
    });
    const cache = new NextcloudMetaRefreshCache(fetchMeta);
    await expect(cache.refresh(file)).resolves.toEqual({
      status: 'missing',
      accountId: 'acc-1',
      fileId: '42',
    });
    expect(isNextcloudFileMissingError({ status: 404 })).toBe(true);
    expect(nextcloudFileRefChanged(file, { ...file, name: 'other.md' })).toBe(
      true
    );
  });
});
