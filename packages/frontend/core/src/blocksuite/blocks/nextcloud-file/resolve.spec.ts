import { describe, expect, test, vi } from 'vitest';

import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '../../../modules/integration/types/nextcloud';
import { fileRefFromBlockProps, resolveNextcloudFileFromUrl } from './resolve';

const account: NextcloudAccount = {
  id: 'acc-1',
  serverUrl: 'https://cloud.example.com',
  username: 'alice',
  rootFolder: '/AFFiNE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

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

describe('resolveNextcloudFileFromUrl', () => {
  test('resolves metadata for a matching connected account URL', async () => {
    const getMeta = vi.fn(async () => file);
    await expect(
      resolveNextcloudFileFromUrl('https://cloud.example.com/f/42', [account], {
        getMeta,
      })
    ).resolves.toEqual({
      status: 'resolved',
      url: 'https://cloud.example.com/f/42',
      file,
    });
    expect(getMeta).toHaveBeenCalledWith('acc-1', '42');
  });

  test('falls back when metadata fetch fails', async () => {
    const getMeta = vi.fn(async () => {
      throw new Error('missing');
    });
    const result = await resolveNextcloudFileFromUrl(
      'https://cloud.example.com/apps/files/files/42',
      [account],
      { getMeta }
    );
    expect(result.status).toBe('fallback');
    if (result.status === 'fallback') {
      expect(result.file.fileId).toBe('42');
      expect(result.file.webUrl).toBe(
        'https://cloud.example.com/apps/files/files/42'
      );
    }
  });

  test('returns unconnected when no Nextcloud account is linked', async () => {
    await expect(
      resolveNextcloudFileFromUrl('https://cloud.example.com/f/42', [], {
        getMeta: vi.fn(),
      })
    ).resolves.toEqual({
      status: 'unconnected',
      url: 'https://cloud.example.com/f/42',
    });
  });

  test('returns unmatched for a different origin', async () => {
    await expect(
      resolveNextcloudFileFromUrl('https://other.example.com/f/42', [account], {
        getMeta: vi.fn(),
      })
    ).resolves.toEqual({
      status: 'unmatched',
      url: 'https://other.example.com/f/42',
    });
  });

  test('rebuilds a file ref from stored block props', () => {
    expect(
      fileRefFromBlockProps({
        accountId: 'acc-1',
        fileId: '42',
        name: 'notes.md',
        webUrl: file.webUrl,
      })
    ).toMatchObject({
      accountId: 'acc-1',
      fileId: '42',
      name: 'notes.md',
    });
    expect(fileRefFromBlockProps({ url: file.webUrl })).toBe(null);
  });
});
