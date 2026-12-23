import { Button, Input } from '@affine/component';
import { useI18n } from '@affine/i18n';
import { useEffect, useState } from 'react';

import type { NextcloudAccount } from '../../../../modules/integration/types/nextcloud';
import {
  type NextcloudFileColumnData,
  normalizeNextcloudFolder,
  resolveNextcloudColumnFolder,
} from '../../../../modules/integration/utils/nextcloud-folder';
import * as styles from './style.css';

const EMPTY_ACCOUNTS: NextcloudAccount[] = [];

export type NextcloudFolderConfigProps = {
  data: NextcloudFileColumnData;
  account?: NextcloudAccount | null;
  accounts?: NextcloudAccount[];
  readonly?: boolean;
  onChange: (data: NextcloudFileColumnData) => void;
};

export const NextcloudFolderConfig = ({
  data,
  account,
  accounts = EMPTY_ACCOUNTS,
  readonly,
  onChange,
}: NextcloudFolderConfigProps) => {
  const t = useI18n();
  const fallback = resolveNextcloudColumnFolder({}, account);
  const [draft, setDraft] = useState(data.defaultFolder ?? '');

  useEffect(() => {
    setDraft(data.defaultFolder ?? '');
  }, [data.defaultFolder]);

  const save = () => {
    const normalized = normalizeNextcloudFolder(draft);
    const next: NextcloudFileColumnData = { ...data };
    if (normalized) {
      next.defaultFolder = normalized;
    } else {
      delete next.defaultFolder;
    }
    onChange(next);
    setDraft(normalized ?? '');
  };

  const clear = () => {
    const next: NextcloudFileColumnData = { ...data };
    delete next.defaultFolder;
    onChange(next);
    setDraft('');
  };

  return (
    <div
      className={styles.folderConfig}
      data-testid="nextcloud-file-folder-config"
    >
      <div className={styles.hint}>
        {t['com.affine.database.nextcloud-file.default-folder']()}
      </div>
      {accounts.length > 1 ? (
        <select
          className={styles.accountSelect}
          data-testid="nextcloud-file-account-select"
          disabled={readonly}
          value={data.accountId ?? account?.id ?? ''}
          onChange={event => {
            const accountId = event.currentTarget.value;
            const next: NextcloudFileColumnData = { ...data };
            if (accountId) {
              next.accountId = accountId;
            } else {
              delete next.accountId;
            }
            onChange(next);
          }}
        >
          {accounts.map(item => (
            <option key={item.id} value={item.id}>
              {item.username} · {item.serverUrl}
            </option>
          ))}
        </select>
      ) : null}
      <Input
        value={draft}
        disabled={readonly}
        placeholder={
          fallback ||
          t['com.affine.database.nextcloud-file.default-folder-placeholder']()
        }
        onChange={value => setDraft(value)}
      />
      <div className={styles.hint}>
        {t['com.affine.database.nextcloud-file.default-folder-hint']()}
      </div>
      {readonly ? null : (
        <div className={styles.folderConfigActions}>
          <Button
            data-testid="nextcloud-file-folder-save"
            onClick={save}
            variant="primary"
          >
            {t['com.affine.database.nextcloud-file.default-folder-save']()}
          </Button>
          <Button
            data-testid="nextcloud-file-folder-clear"
            onClick={clear}
            disabled={!data.defaultFolder && !draft}
          >
            {t['com.affine.database.nextcloud-file.default-folder-clear']()}
          </Button>
        </div>
      )}
    </div>
  );
};
