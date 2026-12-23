import { describe, expect, test, vi } from 'vitest';

import type { NextcloudFileRef } from '../../../modules/integration/types/nextcloud';
import { refreshNextcloudCardFile } from './refresh';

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

describe('refreshNextcloudCardFile', () => {
  test('returns updated metadata only when Nextcloud fields changed', async () => {
    const refreshFileMeta = vi.fn(async () => ({
      status: 'updated' as const,
      changed: true,
      file: {
        ...file,
        name: 'renamed.md',
        path: '/Projects/renamed.md',
      },
    }));
    await expect(
      refreshNextcloudCardFile(file, { refreshFileMeta })
    ).resolves.toEqual({
      status: 'updated',
      file: {
        ...file,
        name: 'renamed.md',
        path: '/Projects/renamed.md',
      },
    });
  });

  test('does not rewrite the card when metadata is unchanged', async () => {
    const refreshFileMeta = vi.fn(async () => ({
      status: 'fresh' as const,
      changed: false,
      file,
    }));
    await expect(
      refreshNextcloudCardFile(file, { refreshFileMeta })
    ).resolves.toEqual({
      status: 'unchanged',
      file,
    });
  });

  test('surfaces a missing-file state when Nextcloud returns 404', async () => {
    const refreshFileMeta = vi.fn(async () => ({
      status: 'missing' as const,
      accountId: 'acc-1',
      fileId: '42',
    }));
    await expect(
      refreshNextcloudCardFile(file, { refreshFileMeta })
    ).resolves.toEqual({
      status: 'missing',
      file,
    });
  });
});
