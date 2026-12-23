import { describe, expect, test, vi } from 'vitest';

vi.mock('@blocksuite/affine/blocks/database', () => ({
  propertyType: (type: string) => ({
    type,
    modelConfig: (ops: Record<string, unknown>) => ({
      type,
      config: ops,
      create: (name: string, data?: unknown) => ({
        type,
        name,
        data: data ?? {},
      }),
      createPropertyMeta: (renderer: unknown) => ({
        type,
        config: ops,
        renderer,
      }),
    }),
  }),
  t: {
    array: { instance: (inner: unknown) => ({ type: 'array', inner }) },
    unknown: { instance: () => ({ type: 'unknown' }) },
  },
}));

import { nextcloudFilePropertyModelConfig } from './define';

describe('nextcloud-file property config', () => {
  test('registers the nextcloud-file type and Nextcloud File display name', () => {
    expect(nextcloudFilePropertyModelConfig.type).toBe('nextcloud-file');
    expect(nextcloudFilePropertyModelConfig.config.name).toBe('Nextcloud File');
    expect(nextcloudFilePropertyModelConfig.create('Files')).toMatchObject({
      type: 'nextcloud-file',
      name: 'Files',
    });
    expect(nextcloudFilePropertyModelConfig.config.rawValue.default()).toEqual(
      []
    );
    expect(
      nextcloudFilePropertyModelConfig.config.propertyData.default()
    ).toEqual({});
    expect(
      nextcloudFilePropertyModelConfig.config.propertyData.schema.parse({
        defaultFolder: '/AFFiNE/Receipts',
        accountId: 'acc-1',
      })
    ).toEqual({
      defaultFolder: '/AFFiNE/Receipts',
      accountId: 'acc-1',
    });
    expect(
      nextcloudFilePropertyModelConfig.config.rawValue.toString({
        value: [
          {
            accountId: 'acc-1',
            fileId: '42',
            path: '/a.pdf',
            name: 'a.pdf',
          },
        ],
        data: {},
      })
    ).toBe('a.pdf');
    expect(
      nextcloudFilePropertyModelConfig.config.jsonValue.isEmpty({
        value: [],
        dataSource: {} as never,
      })
    ).toBe(true);
  });
});
