import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '../../../../modules/integration/types/nextcloud';
import { appendNextcloudFiles, removeNextcloudFile } from './ops';
import type { NextcloudFileRefValue } from './schema';

export type NextcloudUploadClient = {
  upload: (
    accountId: string,
    file: Blob,
    options: { filename: string; path?: string; mime?: string }
  ) => Promise<NextcloudFileRef>;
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

  async uploadFile(file: File, account: NextcloudAccount) {
    const uploaded = await this.nextcloud.upload(account.id, file, {
      filename: file.name,
      path: account.rootFolder,
      mime: file.type || undefined,
    });
    this.appendFiles([uploaded]);
    return uploaded;
  }
}
