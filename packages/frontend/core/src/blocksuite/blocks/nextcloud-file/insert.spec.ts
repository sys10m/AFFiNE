import { describe, expect, test, vi } from 'vitest';

import type { NextcloudFileRef } from '../../../modules/integration/types/nextcloud';
import {
  insertNextcloudFileCard,
  insertNextcloudFileCards,
  nextcloudFileBlockProps,
} from './insert';
import { NextcloudFileBlockFlavour } from './model';

const file: NextcloudFileRef = {
  accountId: 'acc-1',
  fileId: '42',
  path: '/AFFiNE/notes.md',
  name: 'notes.md',
  mime: 'text/markdown',
  size: 128,
  etag: null,
  webUrl: 'https://cloud.example.com/f/42',
};

describe('Nextcloud note card insertion', () => {
  test('builds citation block props from a file ref', () => {
    expect(nextcloudFileBlockProps(file)).toMatchObject({
      style: 'citation',
      accountId: 'acc-1',
      fileId: '42',
      name: 'notes.md',
      url: file.webUrl,
    });
  });

  test('inserts a card after the slash target and removes an empty paragraph', () => {
    const paragraph = {
      id: 'p1',
      flavour: 'affine:paragraph',
      text: { length: 0 },
    };
    const parent = {
      id: 'note',
      children: [paragraph],
    };
    const addBlock = vi.fn(() => 'card-1');
    const deleteBlock = vi.fn();
    const std = {
      store: {
        root: parent,
        getParent: () => parent,
        addBlock,
        deleteBlock,
        getBlock: () => ({ model: { id: 'card-1' } }),
      },
    };

    expect(
      insertNextcloudFileCard(std as never, file, {
        target: paragraph as never,
      })
    ).toBe('card-1');
    expect(addBlock).toHaveBeenCalledWith(
      NextcloudFileBlockFlavour,
      expect.objectContaining({ fileId: '42', style: 'citation' }),
      parent,
      1
    );
    expect(deleteBlock).toHaveBeenCalledWith(paragraph);
  });

  test('inserts one card per picked file', () => {
    const addBlock = vi
      .fn()
      .mockReturnValueOnce('card-1')
      .mockReturnValueOnce('card-2');
    const parent = { id: 'note', children: [] as unknown[] };
    const std = {
      store: {
        root: parent,
        getParent: () => parent,
        addBlock,
        deleteBlock: vi.fn(),
        getBlock: (id: string) => ({ model: { id } }),
      },
    };

    const ids = insertNextcloudFileCards(std as never, [
      file,
      { ...file, fileId: '43', name: 'todo.md' },
    ]);
    expect(ids).toEqual(['card-1', 'card-2']);
    expect(addBlock).toHaveBeenCalledTimes(2);
  });
});
