import type { NextcloudAccount } from '../types/nextcloud';

export type NextcloudFileColumnData = {
  defaultFolder?: string;
  accountId?: string;
};

const DEFAULT_ACCOUNT_FOLDER = '/AFFiNE';

export function normalizeNextcloudFolder(
  folder?: string | null
): string | undefined {
  if (folder == null) {
    return undefined;
  }
  const trimmed = folder.trim();
  if (!trimmed) {
    return undefined;
  }
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const collapsed = withSlash.replace(/\/+/g, '/');
  const segments = collapsed.split('/').filter(Boolean);
  if (segments.some(segment => segment === '.' || segment === '..')) {
    return undefined;
  }
  if (segments.length === 0) {
    return '/';
  }
  return `/${segments.join('/')}`;
}

export function resolveNextcloudColumnAccount(
  accounts: NextcloudAccount[],
  accountId?: string | null
): NextcloudAccount | undefined {
  if (accountId) {
    const matched = accounts.find(account => account.id === accountId);
    if (matched) {
      return matched;
    }
  }
  return accounts[0];
}

export function resolveNextcloudColumnFolder(
  data: NextcloudFileColumnData | null | undefined,
  account?: Pick<NextcloudAccount, 'rootFolder'> | null
): string {
  const columnFolder = normalizeNextcloudFolder(data?.defaultFolder);
  if (columnFolder) {
    return columnFolder;
  }
  const accountFolder = normalizeNextcloudFolder(account?.rootFolder);
  return accountFolder ?? DEFAULT_ACCOUNT_FOLDER;
}

export function parseNextcloudFileColumnData(
  data: unknown
): NextcloudFileColumnData {
  if (!data || typeof data !== 'object') {
    return {};
  }
  const record = data as Record<string, unknown>;
  const next: NextcloudFileColumnData = {};
  if (typeof record.defaultFolder === 'string') {
    const normalized = normalizeNextcloudFolder(record.defaultFolder);
    if (normalized) {
      next.defaultFolder = normalized;
    }
  }
  if (typeof record.accountId === 'string' && record.accountId.trim()) {
    next.accountId = record.accountId.trim();
  }
  return next;
}
