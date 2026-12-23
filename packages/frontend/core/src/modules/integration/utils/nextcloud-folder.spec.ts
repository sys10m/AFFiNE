import { describe, expect, test } from 'vitest';

import type { NextcloudAccount } from '../types/nextcloud';
import {
  normalizeNextcloudFolder,
  parseNextcloudFileColumnData,
  resolveNextcloudColumnAccount,
  resolveNextcloudColumnFolder,
} from './nextcloud-folder';

const accounts: NextcloudAccount[] = [
  {
    id: 'acc-1',
    serverUrl: 'https://cloud.example.com',
    username: 'alice',
    rootFolder: '/AFFiNE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'acc-2',
    serverUrl: 'https://other.example.com',
    username: 'bob',
    rootFolder: '/Docs',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('Nextcloud folder helpers', () => {
  test('normalizes optional column folders and rejects traversal', () => {
    expect(normalizeNextcloudFolder('AFFiNE/Receipts')).toBe(
      '/AFFiNE/Receipts'
    );
    expect(normalizeNextcloudFolder(' /AFFiNE//Projects/ ')).toBe(
      '/AFFiNE/Projects'
    );
    expect(normalizeNextcloudFolder('')).toBeUndefined();
    expect(normalizeNextcloudFolder('/AFFiNE/../secret')).toBeUndefined();
  });

  test('falls back to the account default folder when the column folder is unset', () => {
    expect(resolveNextcloudColumnFolder({}, accounts[0])).toBe('/AFFiNE');
    expect(
      resolveNextcloudColumnFolder(
        { defaultFolder: '/AFFiNE/Receipts' },
        accounts[0]
      )
    ).toBe('/AFFiNE/Receipts');
  });

  test('selects a configured account and persists parsed column data', () => {
    expect(resolveNextcloudColumnAccount(accounts, 'acc-2')?.id).toBe('acc-2');
    expect(resolveNextcloudColumnAccount(accounts, 'missing')?.id).toBe(
      'acc-1'
    );
    expect(
      parseNextcloudFileColumnData({
        defaultFolder: 'AFFiNE/Projects',
        accountId: 'acc-2',
      })
    ).toEqual({
      defaultFolder: '/AFFiNE/Projects',
      accountId: 'acc-2',
    });
  });
});
