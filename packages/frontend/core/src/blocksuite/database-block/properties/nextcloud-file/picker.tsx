import { Button, Input, Loading, Modal } from '@affine/component';
import { useI18n } from '@affine/i18n';
import { FileIcon, FolderIcon } from '@blocksuite/icons/rc';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type {
  NextcloudBrowseResult,
  NextcloudFileRef,
} from '../../../../modules/integration/types/nextcloud';
import { nextcloudFileKey } from './ops';
import * as styles from './style.css';

export type NextcloudPickerClient = {
  browse: (accountId: string, path?: string) => Promise<NextcloudBrowseResult>;
  search: (accountId: string, query: string) => Promise<NextcloudBrowseResult>;
};

export type NextcloudFilePickerProps = {
  open: boolean;
  accountId: string | null;
  connected: boolean;
  client: NextcloudPickerClient;
  initialPath?: string;
  onClose: () => void;
  onSelect: (files: NextcloudFileRef[]) => void;
  onConnect?: () => void;
  onUpload?: () => void;
};

function parentPath(path: string) {
  const trimmed = path.replace(/\/+$/, '');
  if (!trimmed || trimmed === '/') {
    return '/';
  }
  const index = trimmed.lastIndexOf('/');
  if (index <= 0) {
    return '/';
  }
  return trimmed.slice(0, index);
}

export const NextcloudFilePicker = ({
  open,
  accountId,
  connected,
  client,
  initialPath = '/',
  onClose,
  onSelect,
  onConnect,
  onUpload,
}: NextcloudFilePickerProps) => {
  const t = useI18n();
  const browseErrorMessage =
    t['com.affine.database.nextcloud-file.browse-error']();
  const startPath = initialPath || '/';
  const [path, setPath] = useState(startPath);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<NextcloudBrowseResult | null>(null);
  const [selected, setSelected] = useState<Record<string, NextcloudFileRef>>(
    {}
  );

  const load = useCallback(
    async (nextPath: string, nextQuery: string) => {
      if (!accountId) {
        setResult(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const data = nextQuery.trim()
          ? await client.search(accountId, nextQuery.trim())
          : await client.browse(accountId, nextPath);
        setResult(data);
        setPath(data.path || nextPath);
      } catch (err) {
        console.error('Failed to browse Nextcloud files', err);
        setError(browseErrorMessage);
        setResult(null);
      } finally {
        setLoading(false);
      }
    },
    [accountId, browseErrorMessage, client]
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    setQuery('');
    setSelected({});
    setPath(startPath);
    load(startPath, '').catch(() => undefined);
  }, [load, open, startPath]);

  const selectedFiles = useMemo(() => Object.values(selected), [selected]);

  const toggleFile = (file: NextcloudFileRef) => {
    const key = nextcloudFileKey(file);
    setSelected(current => {
      const next = { ...current };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = file;
      }
      return next;
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={nextOpen => {
        if (!nextOpen) {
          onClose();
        }
      }}
      width={560}
      title={t['com.affine.database.nextcloud-file.picker-title']()}
    >
      <div className={styles.pickerBody} data-testid="nextcloud-file-picker">
        {!connected || !accountId ? (
          <div data-testid="nextcloud-file-picker-unconnected">
            <div className={styles.hint}>
              {t['com.affine.database.nextcloud-file.unconnected']()}
            </div>
            {onConnect ? (
              <Button variant="primary" onClick={onConnect}>
                {t['com.affine.database.nextcloud-file.connect']()}
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <div className={styles.pickerToolbar}>
              <Button
                onClick={() => {
                  const next = parentPath(path);
                  setQuery('');
                  load(next, '').catch(() => undefined);
                }}
                disabled={path === '/' || !!query.trim()}
              >
                {t['com.affine.database.nextcloud-file.up']()}
              </Button>
              <div
                className={styles.hint}
                data-testid="nextcloud-file-picker-path"
              >
                {query.trim()
                  ? t['com.affine.database.nextcloud-file.search-results']()
                  : path}
              </div>
            </div>
            <Input
              value={query}
              placeholder={t[
                'com.affine.database.nextcloud-file.search-placeholder'
              ]()}
              onChange={value => {
                setQuery(value);
              }}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  load(path, query).catch(() => undefined);
                }
              }}
            />
            <Button
              onClick={() => {
                load(path, query).catch(() => undefined);
              }}
            >
              {t['com.affine.database.nextcloud-file.search']()}
            </Button>
            {loading ? <Loading size={20} /> : null}
            {error ? (
              <div
                className={styles.errorText}
                data-testid="nextcloud-file-picker-error"
              >
                {error}
              </div>
            ) : null}
            {!loading &&
            result &&
            result.folders.length === 0 &&
            result.files.length === 0 ? (
              <div
                className={styles.hint}
                data-testid="nextcloud-file-picker-empty"
              >
                {t['com.affine.database.nextcloud-file.empty-folder']()}
              </div>
            ) : null}
            <div className={styles.pickerList}>
              {result?.folders.map(folder => (
                <div
                  key={folder.path}
                  className={styles.pickerRow}
                  data-testid={`nextcloud-folder-${folder.name}`}
                  onClick={() => {
                    setQuery('');
                    load(folder.path, '').catch(() => undefined);
                  }}
                >
                  <FolderIcon width={18} height={18} />
                  <span>{folder.name}</span>
                </div>
              ))}
              {result?.files.map(file => {
                const key = nextcloudFileKey(file);
                const isSelected = !!selected[key];
                return (
                  <div
                    key={key}
                    className={`${styles.pickerRow} ${
                      isSelected ? styles.pickerRowSelected : ''
                    }`}
                    data-testid={`nextcloud-file-${file.fileId}`}
                    onClick={() => toggleFile(file)}
                  >
                    <FileIcon width={18} height={18} />
                    <span>{file.name}</span>
                  </div>
                );
              })}
            </div>
            <div className={styles.pickerFooter}>
              {onUpload ? (
                <Button
                  data-testid="nextcloud-file-picker-upload"
                  onClick={onUpload}
                >
                  {t['com.affine.database.nextcloud-file.upload']()}
                </Button>
              ) : null}
              <Button onClick={onClose}>
                {t['com.affine.database.nextcloud-file.cancel']()}
              </Button>
              <Button
                variant="primary"
                disabled={selectedFiles.length === 0}
                onClick={() => {
                  onSelect(selectedFiles);
                  onClose();
                }}
              >
                {t['com.affine.database.nextcloud-file.add-selected']()}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
