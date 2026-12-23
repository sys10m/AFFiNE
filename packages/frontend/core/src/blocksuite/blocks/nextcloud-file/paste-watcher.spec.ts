import { describe, expect, test, vi } from 'vitest';

import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '../../../modules/integration/types/nextcloud';
import { isNextcloudFileUrlShape } from '../../../modules/integration/utils/nextcloud-file-url';
import { insertNextcloudFileCard } from './insert';
import { resolveNextcloudFileFromUrl } from './resolve';

const account: NextcloudAccount = {
  id: 'acc-1',
  serverUrl: 'https://cloud.example.com',
  username: 'alice',
  rootFolder: '/',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const file: NextcloudFileRef = {
  accountId: 'acc-1',
  fileId: '42',
  path: '/notes.md',
  name: 'notes.md',
  mime: 'text/markdown',
  size: 12,
  etag: null,
  webUrl: 'https://cloud.example.com/f/42',
};

describe('Nextcloud URL paste resolution', () => {
  test('recognizes pasted Nextcloud file URLs and ignores other links', () => {
    expect(isNextcloudFileUrlShape('https://cloud.example.com/f/42')).toBe(
      true
    );
    expect(
      isNextcloudFileUrlShape(
        'https://cloud.example.com/apps/files/?dir=/&fileid=42'
      )
    ).toBe(true);
    expect(isNextcloudFileUrlShape('https://affine.pro')).toBe(false);
  });

  test('turns a resolved paste into a Nextcloud file card', async () => {
    const result = await resolveNextcloudFileFromUrl(
      'https://cloud.example.com/f/42',
      [account],
      { getMeta: vi.fn(async () => file) }
    );
    expect(result.status).toBe('resolved');
    if (result.status !== 'resolved') {
      return;
    }

    const addBlock = vi.fn(() => 'card-1');
    const parent = { children: [] as unknown[] };
    const std = {
      store: {
        root: parent,
        getParent: () => parent,
        addBlock,
        deleteBlock: vi.fn(),
      },
    };
    insertNextcloudFileCard(std as never, result.file, {
      url: 'https://cloud.example.com/f/42',
    });
    expect(addBlock).toHaveBeenCalledWith(
      'affine:embed-nextcloud',
      expect.objectContaining({
        fileId: '42',
        name: 'notes.md',
        style: 'citation',
      }),
      parent,
      0
    );
  });
});
