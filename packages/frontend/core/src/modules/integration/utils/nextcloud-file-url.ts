import type { NextcloudAccount } from '../types/nextcloud';

export type ParsedNextcloudFileUrl = {
  href: string;
  origin: string;
  pathname: string;
  fileId: string;
};

export type MatchedNextcloudFileUrl = ParsedNextcloudFileUrl & {
  accountId: string;
};

/**
 * Broad Nextcloud file URL shape. Origin matching against connected accounts
 * is applied separately because self-hosted hosts are user-specific.
 */
export const nextcloudFileUrlRegex =
  /(?:\/(?:index\.php\/)?f\/\d+|\/(?:index\.php\/)?apps\/files\/files\/\d+|[?&]fileid=\d+)/i;

function parseHttpUrl(input: string): URL | null {
  try {
    const url = new URL(input);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

function normalizePathname(pathname: string) {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

function fileIdFromPath(pathname: string): string | null {
  const shortLink = pathname.match(/(?:\/index\.php)?\/f\/(\d+)$/i);
  if (shortLink?.[1]) {
    return shortLink[1];
  }
  const filesApp = pathname.match(
    /(?:\/index\.php)?\/apps\/files\/files\/(\d+)$/i
  );
  return filesApp?.[1] ?? null;
}

function isFilesAppPath(pathname: string) {
  return /(?:\/index\.php)?\/apps\/files(?:\/.*)?$/i.test(pathname);
}

export function parseNextcloudFileUrl(
  input: string
): ParsedNextcloudFileUrl | null {
  const url = parseHttpUrl(input.trim());
  if (!url) {
    return null;
  }

  const pathname = normalizePathname(url.pathname);
  const pathFileId = fileIdFromPath(pathname);
  if (pathFileId) {
    return {
      href: url.toString(),
      origin: url.origin,
      pathname,
      fileId: pathFileId,
    };
  }

  const queryFileId =
    url.searchParams.get('fileid') ?? url.searchParams.get('fileId');
  if (queryFileId && /^\d+$/.test(queryFileId) && isFilesAppPath(pathname)) {
    return {
      href: url.toString(),
      origin: url.origin,
      pathname,
      fileId: queryFileId,
    };
  }

  return null;
}

export function normalizeNextcloudServerBase(serverUrl: string): {
  origin: string;
  basePath: string;
} | null {
  const url = parseHttpUrl(serverUrl);
  if (!url) {
    return null;
  }
  const basePath = normalizePathname(url.pathname);
  return {
    origin: url.origin,
    basePath: basePath === '/' ? '' : basePath,
  };
}

export function matchNextcloudAccount(
  parsed: ParsedNextcloudFileUrl,
  accounts: Array<Pick<NextcloudAccount, 'id' | 'serverUrl'>>
): Pick<NextcloudAccount, 'id' | 'serverUrl'> | null {
  return (
    accounts.find(account => {
      const base = normalizeNextcloudServerBase(account.serverUrl);
      if (!base || base.origin !== parsed.origin) {
        return false;
      }
      if (!base.basePath) {
        return true;
      }
      return (
        parsed.pathname === base.basePath ||
        parsed.pathname.startsWith(`${base.basePath}/`)
      );
    }) ?? null
  );
}

export function matchNextcloudFileUrl(
  input: string,
  accounts: Array<Pick<NextcloudAccount, 'id' | 'serverUrl'>>
): MatchedNextcloudFileUrl | null {
  const parsed = parseNextcloudFileUrl(input);
  if (!parsed) {
    return null;
  }
  const account = matchNextcloudAccount(parsed, accounts);
  if (!account) {
    return null;
  }
  return {
    ...parsed,
    accountId: account.id,
  };
}

export function isNextcloudFileUrlShape(input: string) {
  return parseNextcloudFileUrl(input) !== null;
}
