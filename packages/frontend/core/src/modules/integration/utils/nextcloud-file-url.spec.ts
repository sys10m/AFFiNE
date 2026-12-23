import { describe, expect, test } from 'vitest';

import type { NextcloudAccount } from '../types/nextcloud';
import {
  isNextcloudFileUrlShape,
  matchNextcloudFileUrl,
  parseNextcloudFileUrl,
} from './nextcloud-file-url';

const accounts: Array<Pick<NextcloudAccount, 'id' | 'serverUrl'>> = [
  { id: 'acc-1', serverUrl: 'https://cloud.example.com' },
  { id: 'acc-2', serverUrl: 'https://files.example.com/nextcloud' },
];

describe('Nextcloud file URL parser', () => {
  test('parses /f/<id> short links', () => {
    expect(parseNextcloudFileUrl('https://cloud.example.com/f/42')).toEqual({
      href: 'https://cloud.example.com/f/42',
      origin: 'https://cloud.example.com',
      pathname: '/f/42',
      fileId: '42',
    });
  });

  test('parses index.php /f/<id> links', () => {
    expect(
      parseNextcloudFileUrl('https://cloud.example.com/index.php/f/99')?.fileId
    ).toBe('99');
  });

  test('parses /apps/files/files/<id> links', () => {
    expect(
      parseNextcloudFileUrl('https://cloud.example.com/apps/files/files/123')
        ?.fileId
    ).toBe('123');
  });

  test('parses apps/files fileid query links', () => {
    expect(
      parseNextcloudFileUrl(
        'https://cloud.example.com/apps/files/?dir=/AFFiNE&fileid=77'
      )?.fileId
    ).toBe('77');
    expect(
      parseNextcloudFileUrl(
        'https://cloud.example.com/index.php/apps/files?fileid=88'
      )?.fileId
    ).toBe('88');
  });

  test('rejects non-matching URLs', () => {
    expect(parseNextcloudFileUrl('https://cloud.example.com/apps/files/')).toBe(
      null
    );
    expect(parseNextcloudFileUrl('https://example.com/docs/42')).toBe(null);
    expect(parseNextcloudFileUrl('not-a-url')).toBe(null);
    expect(isNextcloudFileUrlShape('https://youtube.com/watch?v=1')).toBe(
      false
    );
  });

  test('matches connected account origins and subdirectory installs', () => {
    expect(
      matchNextcloudFileUrl('https://cloud.example.com/f/42', accounts)
    ).toMatchObject({ accountId: 'acc-1', fileId: '42' });
    expect(
      matchNextcloudFileUrl(
        'https://files.example.com/nextcloud/apps/files/files/5',
        accounts
      )
    ).toMatchObject({ accountId: 'acc-2', fileId: '5' });
  });

  test('does not match a Nextcloud-shaped URL on another origin', () => {
    expect(
      matchNextcloudFileUrl('https://other.example.com/f/42', accounts)
    ).toBe(null);
    expect(
      matchNextcloudFileUrl('https://files.example.com/f/42', accounts)
    ).toBe(null);
  });
});
