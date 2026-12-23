import { describe, expect, test } from 'vitest';

import {
  nextcloudContentPath,
  nextcloudPreviewPath,
  toAbsoluteServerUrl,
} from '../utils/nextcloud-urls';

describe('Nextcloud URL helpers', () => {
  test('builds content, preview, and open URLs', () => {
    expect(
      toAbsoluteServerUrl(
        'https://affine.example.com',
        nextcloudContentPath('acc 1', '42')
      )
    ).toBe(
      'https://affine.example.com/api/nextcloud/accounts/acc%201/files/42/content'
    );
    expect(
      toAbsoluteServerUrl(
        'https://affine.example.com',
        nextcloudPreviewPath('acc-1', '99')
      )
    ).toBe(
      'https://affine.example.com/api/nextcloud/accounts/acc-1/files/99/preview'
    );
  });
});
