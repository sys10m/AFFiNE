import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '../../../../modules/integration/types/nextcloud';
import { resolveNextcloudColumnFolder } from '../../../../modules/integration/utils/nextcloud-folder';
import type {
  NextcloudMetaRefreshOptions,
  NextcloudMetaRefreshResult,
} from '../../../../modules/integration/utils/nextcloud-meta-refresh';
import {
  appendNextcloudFiles,
  removeNextcloudFile,
  replaceNextcloudFile,
} from './ops';
import type { NextcloudFileColumnData, NextcloudFileRefValue } from './schema';

export type NextcloudUploadClient = {
  upload: (
    accountId: string,
    file: Blob,
    options: { filename: string; path?: string; mime?: string }
  ) => Promise<NextcloudFileRef>;
  refreshFileMeta?: (
    file: NextcloudFileRef,
    options?: NextcloudMetaRefreshOptions
  ) => Promise<NextcloudMetaRefreshResult>;
  refreshFileMetas?: (
    files: NextcloudFileRef[],
    options?: NextcloudMetaRefreshOptions
  ) => Promise<NextcloudMetaRefreshResult[]>;
};

export class NextcloudFileCellController {
  constructor(
    private readonly getValue: () => NextcloudFileRefValue[] | null | undefined,
    private readonly setValue: (value: NextcloudFileRef[]) => void,
    private readonly nextcloud: NextcloudUploadClient
  ) {}

  appendFiles(files: Array<NextcloudFileRefValue | NextcloudFileRef>) {
    const next = appendNextcloudFiles(this.getValue(), files);
    this.setValue(next);
    return next;
  }

  removeFile(file: Pick<NextcloudFileRef, 'accountId' | 'fileId'>) {
    const next = removeNextcloudFile(this.getValue(), file);
    this.setValue(next);
    return next;
  }

  replaceFile(file: NextcloudFileRef) {
    const next = replaceNextcloudFile(this.getValue(), file);
    this.setValue(next);
    return next;
  }

  async uploadFile(
    file: File,
    account: NextcloudAccount,
    columnData?: NextcloudFileColumnData | null
  ) {
    const uploaded = await this.nextcloud.upload(account.id, file, {
      filename: file.name,
      path: resolveNextcloudColumnFolder(columnData, account),
      mime: file.type || undefined,
    });
    this.appendFiles([uploaded]);
    return uploaded;
  }

  async refreshFiles(options?: NextcloudMetaRefreshOptions) {
    const files = this.getValue() ?? [];
    if (!files.length) {
      return {
        missingKeys: [] as string[],
        changed: false,
      };
    }
    const refreshMany = this.nextcloud.refreshFileMetas?.bind(this.nextcloud);
    const refreshOne = this.nextcloud.refreshFileMeta?.bind(this.nextcloud);
    if (!refreshMany && !refreshOne) {
      return { missingKeys: [] as string[], changed: false };
    }

    const currentFiles = files as NextcloudFileRef[];
    const results = refreshMany
      ? await refreshMany(currentFiles, options)
      : refreshOne
        ? await Promise.all(currentFiles.map(file => refreshOne(file, options)))
        : [];

    const missingKeys: string[] = [];
    let next = [...(files as NextcloudFileRef[])];
    let changed = false;

    results.forEach((result, index) => {
      const current = files[index] as NextcloudFileRef;
      if (result.status === 'missing') {
        missingKeys.push(`${current.accountId}:${current.fileId}`);
        return;
      }
      if (
        (result.status === 'updated' || result.status === 'fresh') &&
        result.changed
      ) {
        next = replaceNextcloudFile(next, result.file);
        changed = true;
      }
    });

    if (changed) {
      this.setValue(next);
    }
    return { missingKeys, changed };
  }
}
