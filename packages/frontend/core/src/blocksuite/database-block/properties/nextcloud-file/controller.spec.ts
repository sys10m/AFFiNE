import { describe, expect, test, vi } from 'vitest';

import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '../../../../modules/integration/types/nextcloud';
import { NextcloudFileCellController } from './controller';

const account: NextcloudAccount = {
  id: 'acc-1',
  serverUrl: 'https://cloud.example.com',
  username: 'alice',
  rootFolder: '/AFFiNE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const uploaded: NextcloudFileRef = {
  accountId: 'acc-1',
  fileId: '42',
  path: '/AFFiNE/report.pdf',
  name: 'report.pdf',
  mime: 'application/pdf',
  size: 12,
  etag: '"etag"',
  webUrl: 'https://cloud.example.com/f/42',
};

describe('NextcloudFileCellController', () => {
  test('uploads through Nextcloud and appends the returned file ref', async () => {
    let value: NextcloudFileRef[] = [];
    const upload = vi.fn(async () => uploaded);
    const controller = new NextcloudFileCellController(
      () => value,
      next => {
        value = next;
      },
      { upload }
    );

    const file = new File(['hello'], 'report.pdf', { type: 'application/pdf' });
    await controller.uploadFile(file, account);

    expect(upload).toHaveBeenCalledWith('acc-1', file, {
      filename: 'report.pdf',
      path: '/AFFiNE',
      mime: 'application/pdf',
    });
    expect(value).toEqual([uploaded]);
  });

  test('uploads into the column default folder when configured', async () => {
    let value: NextcloudFileRef[] = [];
    const upload = vi.fn(async () => uploaded);
    const controller = new NextcloudFileCellController(
      () => value,
      next => {
        value = next;
      },
      { upload }
    );

    const file = new File(['hello'], 'receipt.pdf', {
      type: 'application/pdf',
    });
    await controller.uploadFile(file, account, {
      defaultFolder: '/AFFiNE/Receipts',
    });

    expect(upload).toHaveBeenCalledWith('acc-1', file, {
      filename: 'receipt.pdf',
      path: '/AFFiNE/Receipts',
      mime: 'application/pdf',
    });
  });

  test('keeps existing refs and surfaces upload errors', async () => {
    let value: NextcloudFileRef[] = [uploaded];
    const upload = vi.fn(async () => {
      throw new Error('upload failed');
    });
    const controller = new NextcloudFileCellController(
      () => value,
      next => {
        value = next;
      },
      { upload }
    );

    await expect(
      controller.uploadFile(
        new File(['x'], 'fail.txt', { type: 'text/plain' }),
        account
      )
    ).rejects.toThrow('upload failed');
    expect(value).toEqual([uploaded]);
  });

  test('appends picked files and removes a file ref', () => {
    let value: NextcloudFileRef[] = [];
    const controller = new NextcloudFileCellController(
      () => value,
      next => {
        value = next;
      },
      { upload: vi.fn() }
    );

    controller.appendFiles([uploaded]);
    expect(value).toEqual([uploaded]);
    controller.removeFile(uploaded);
    expect(value).toEqual([]);
  });

  test('updates stored refs only when refreshed metadata changed', async () => {
    let value: NextcloudFileRef[] = [uploaded];
    const renamed = {
      ...uploaded,
      name: 'renamed.pdf',
      path: '/AFFiNE/archive/renamed.pdf',
    };
    const refreshFileMetas = vi.fn(
      async (): Promise<
        Array<{
          status: 'fresh' | 'updated';
          changed: boolean;
          file: NextcloudFileRef;
        }>
      > => [{ status: 'updated', changed: true, file: renamed }]
    );
    const controller = new NextcloudFileCellController(
      () => value,
      next => {
        value = next;
      },
      { upload: vi.fn(), refreshFileMetas }
    );

    await expect(controller.refreshFiles()).resolves.toEqual({
      missingKeys: [],
      changed: true,
    });
    expect(value).toEqual([renamed]);

    refreshFileMetas.mockResolvedValueOnce([
      { status: 'fresh' as const, changed: false, file: renamed },
    ]);
    const setValue = vi.fn();
    const unchanged = new NextcloudFileCellController(
      () => value,
      next => {
        value = next;
        setValue(next);
      },
      { upload: vi.fn(), refreshFileMetas }
    );
    await unchanged.refreshFiles();
    expect(setValue).not.toHaveBeenCalled();
  });

  test('keeps the cached chip data when a file is missing in Nextcloud', async () => {
    let value: NextcloudFileRef[] = [uploaded];
    const controller = new NextcloudFileCellController(
      () => value,
      next => {
        value = next;
      },
      {
        upload: vi.fn(),
        refreshFileMetas: vi.fn(async () => [
          {
            status: 'missing' as const,
            accountId: 'acc-1',
            fileId: '42',
          },
        ]),
      }
    );

    await expect(controller.refreshFiles()).resolves.toEqual({
      missingKeys: ['acc-1:42'],
      changed: false,
    });
    expect(value).toEqual([uploaded]);
  });
});
