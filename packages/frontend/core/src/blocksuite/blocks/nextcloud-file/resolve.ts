import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '../../../modules/integration/types/nextcloud';
import { matchNextcloudFileUrl } from '../../../modules/integration/utils/nextcloud-file-url';

export type NextcloudMetaClient = {
  getMeta: (accountId: string, fileId: string) => Promise<NextcloudFileRef>;
};

export type NextcloudUrlResolveResult =
  | { status: 'unmatched'; url: string }
  | { status: 'unconnected'; url: string }
  | { status: 'resolved'; url: string; file: NextcloudFileRef }
  | { status: 'fallback'; url: string; file: NextcloudFileRef };

export function fallbackNextcloudFileRef(
  accountId: string,
  fileId: string,
  url: string
): NextcloudFileRef {
  return {
    accountId,
    fileId,
    path: '',
    name: `Nextcloud file ${fileId}`,
    mime: null,
    size: null,
    etag: null,
    webUrl: url,
  };
}

export async function resolveNextcloudFileFromUrl(
  url: string,
  accounts: NextcloudAccount[],
  client: NextcloudMetaClient
): Promise<NextcloudUrlResolveResult> {
  if (accounts.length === 0) {
    return { status: 'unconnected', url };
  }

  const matched = matchNextcloudFileUrl(url, accounts);
  if (!matched) {
    return { status: 'unmatched', url };
  }

  try {
    const file = await client.getMeta(matched.accountId, matched.fileId);
    return { status: 'resolved', url, file };
  } catch (err) {
    console.error('Failed to resolve Nextcloud file metadata', err);
    return {
      status: 'fallback',
      url,
      file: fallbackNextcloudFileRef(matched.accountId, matched.fileId, url),
    };
  }
}

export function fileRefFromBlockProps(props: {
  accountId?: string;
  fileId?: string;
  path?: string;
  name?: string;
  mime?: string | null;
  size?: number | null;
  etag?: string | null;
  webUrl?: string;
  url?: string;
}): NextcloudFileRef | null {
  if (!props.accountId || !props.fileId) {
    return null;
  }
  return {
    accountId: props.accountId,
    fileId: props.fileId,
    path: props.path ?? '',
    name: props.name || `Nextcloud file ${props.fileId}`,
    mime: props.mime ?? null,
    size: props.size ?? null,
    etag: props.etag ?? null,
    webUrl: props.webUrl || props.url || '',
  };
}
