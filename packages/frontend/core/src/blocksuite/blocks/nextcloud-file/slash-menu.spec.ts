/**
 * @vitest-environment happy-dom
 */

import { describe, expect, test, vi } from 'vitest';

vi.mock('./open-picker', () => ({
  openNextcloudSlashPicker: vi.fn(),
}));

import { NextcloudEditorBridgeIdentifier } from './editor-service';
import { openNextcloudSlashPicker } from './open-picker';
import { nextcloudSlashMenuConfig } from './slash-menu';

describe('Nextcloud slash menu', () => {
  test('registers a /nextcloud file item', () => {
    const items = nextcloudSlashMenuConfig.items;
    expect(Array.isArray(items)).toBe(true);
    if (!Array.isArray(items)) {
      return;
    }
    expect(items[0]).toMatchObject({
      name: 'Nextcloud file',
      searchAlias: ['nextcloud', 'file', 'cite'],
    });
  });

  test('opens the picker and inserts selected files', async () => {
    const items = nextcloudSlashMenuConfig.items;
    if (!Array.isArray(items) || !('action' in items[0])) {
      throw new Error('expected slash action');
    }

    const file = {
      accountId: 'acc-1',
      fileId: '42',
      path: '/notes.md',
      name: 'notes.md',
      mime: 'text/markdown',
      size: 12,
      etag: null,
      webUrl: 'https://cloud.example.com/f/42',
    };
    const addBlock = vi.fn(() => 'card-1');
    const parent = { children: [{ id: 'p1' }] };
    const model = {
      id: 'p1',
      flavour: 'affine:paragraph',
      text: { length: 0 },
    };
    parent.children = [model];

    vi.mocked(openNextcloudSlashPicker).mockImplementation(({ onSelect }) => {
      onSelect([file]);
      return () => undefined;
    });

    const std = {
      getOptional: (identifier: unknown) => {
        if (identifier === NextcloudEditorBridgeIdentifier) {
          return {
            ensureAccounts: async () => [{ id: 'acc-1' }],
            openSettings: vi.fn(),
          };
        }
        return null;
      },
      store: {
        root: parent,
        getParent: () => parent,
        addBlock,
        deleteBlock: vi.fn(),
        getBlock: () => ({ model: { id: 'card-1' } }),
      },
    };

    items[0].action({ std: std as never, model: model as never });
    await Promise.resolve();
    await Promise.resolve();

    expect(openNextcloudSlashPicker).toHaveBeenCalled();
    expect(addBlock).toHaveBeenCalled();
  });

  test('prompts to connect Nextcloud when no account is linked', async () => {
    const items = nextcloudSlashMenuConfig.items;
    if (!Array.isArray(items) || !('action' in items[0])) {
      throw new Error('expected slash action');
    }
    const openSettings = vi.fn();
    vi.mocked(openNextcloudSlashPicker).mockImplementation(
      () => () => undefined
    );

    const std = {
      getOptional: () => ({
        ensureAccounts: async () => [],
        openSettings,
      }),
    };

    items[0].action({
      std: std as never,
      model: { id: 'p1' } as never,
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(openSettings).toHaveBeenCalled();
    expect(openNextcloudSlashPicker).toHaveBeenCalled();
  });
});
