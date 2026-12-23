import { NextcloudFilePicker } from '@affine/core/blocksuite/database-block/properties/nextcloud-file/picker';
import { NextcloudService } from '@affine/core/modules/integration/services/nextcloud';
import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '@affine/core/modules/integration/types/nextcloud';
import { openFilesWith } from '@blocksuite/affine/shared/utils';
import { useLiveData, useService } from '@toeverything/infra';
import { useCallback, useEffect, useState } from 'react';

export type NextcloudSlashPickerHostProps = {
  open: boolean;
  onClose: () => void;
  onSelect: (files: NextcloudFileRef[]) => void;
  onConnect: () => void;
};

export const NextcloudSlashPickerHost = ({
  open,
  onClose,
  onSelect,
  onConnect,
}: NextcloudSlashPickerHostProps) => {
  const nextcloud = useService(NextcloudService);
  const accounts = useLiveData(nextcloud.accounts$);
  const [, setUploading] = useState(false);
  const account: NextcloudAccount | undefined = accounts[0];

  useEffect(() => {
    if (!open) {
      return;
    }
    nextcloud.listAccounts().catch(() => undefined);
  }, [nextcloud, open]);

  const uploadFiles = useCallback(async () => {
    if (!account) {
      onConnect();
      return;
    }
    const selected = await openFilesWith();
    if (!selected?.length) {
      return;
    }
    setUploading(true);
    try {
      const uploaded: NextcloudFileRef[] = [];
      for (const file of selected) {
        uploaded.push(
          await nextcloud.upload(account.id, file, {
            filename: file.name,
            path: account.rootFolder,
            mime: file.type || undefined,
          })
        );
      }
      onSelect(uploaded);
      onClose();
    } catch (err) {
      console.error('Failed to upload Nextcloud file from slash command', err);
    } finally {
      setUploading(false);
    }
  }, [account, nextcloud, onClose, onConnect, onSelect]);

  return (
    <NextcloudFilePicker
      open={open}
      accountId={account?.id ?? null}
      connected={!!account}
      client={nextcloud}
      onClose={onClose}
      onSelect={files => {
        onSelect(files);
      }}
      onConnect={onConnect}
      onUpload={() => {
        uploadFiles().catch(() => undefined);
      }}
    />
  );
};
