import type { NextcloudFileRef } from '../../../modules/integration/types/nextcloud';
import {
  mergeNextcloudFileRef,
  nextcloudFileRefChanged,
  type NextcloudMetaRefreshOptions,
  type NextcloudMetaRefreshResult,
} from '../../../modules/integration/utils/nextcloud-meta-refresh';

export type NextcloudCardRefreshClient = {
  refreshFileMeta: (
    file: NextcloudFileRef,
    options?: NextcloudMetaRefreshOptions
  ) => Promise<NextcloudMetaRefreshResult>;
};

export type NextcloudCardRefreshOutcome =
  | { status: 'unchanged'; file: NextcloudFileRef }
  | { status: 'updated'; file: NextcloudFileRef }
  | { status: 'missing'; file: NextcloudFileRef }
  | { status: 'error'; file: NextcloudFileRef; error: unknown };

export async function refreshNextcloudCardFile(
  file: NextcloudFileRef,
  client: NextcloudCardRefreshClient,
  options?: NextcloudMetaRefreshOptions
): Promise<NextcloudCardRefreshOutcome> {
  const result = await client.refreshFileMeta(file, options);
  if (result.status === 'missing') {
    return { status: 'missing', file };
  }
  if (result.status === 'error') {
    return { status: 'error', file, error: result.error };
  }
  const merged = mergeNextcloudFileRef(file, result.file);
  if (!nextcloudFileRefChanged(file, merged)) {
    return { status: 'unchanged', file };
  }
  return { status: 'updated', file: merged };
}
