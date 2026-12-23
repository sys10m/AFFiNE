import { Button } from '@affine/component';
import type { NextcloudFileRef } from '@affine/core/modules/integration/types/nextcloud';
import { useI18n } from '@affine/i18n';
import { FileIcon } from '@blocksuite/icons/rc';
import { filesize } from 'filesize';
import type { MouseEvent } from 'react';

import * as styles from './card.css';

export type NextcloudFileCardStatus =
  | 'ready'
  | 'loading'
  | 'unconnected'
  | 'fallback'
  | 'missing';

export type NextcloudFileCardProps = {
  file: NextcloudFileRef | null;
  url: string;
  status: NextcloudFileCardStatus;
  onPreview: (file: NextcloudFileRef) => void;
  onOpenInNextcloud: (file: NextcloudFileRef) => void;
  onConnect?: () => void;
  onRefresh?: () => void;
};

function breadcrumb(path: string) {
  if (!path) {
    return '';
  }
  return path.split('/').filter(Boolean).join(' / ');
}

function metaLine(file: NextcloudFileRef) {
  const parts = [breadcrumb(file.path) || file.path];
  if (typeof file.size === 'number') {
    parts.push(filesize(file.size, { standard: 'jedec' }));
  }
  if (file.mime) {
    parts.push(file.mime);
  }
  return parts.filter(Boolean).join(' · ');
}

export const NextcloudFileCard = ({
  file,
  url,
  status,
  onPreview,
  onOpenInNextcloud,
  onConnect,
  onRefresh,
}: NextcloudFileCardProps) => {
  const t = useI18n();
  const title =
    file?.name ||
    (status === 'loading'
      ? t['com.affine.note.nextcloud-file.loading']()
      : url);

  const handlePreview = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    if (file) {
      onPreview(file);
    }
  };

  return (
    <div
      className={styles.card}
      data-testid="nextcloud-file-card"
      data-status={status}
      onClick={handlePreview}
    >
      <div className={styles.header}>
        <div className={styles.icon}>
          <FileIcon width={16} height={16} />
        </div>
        <div className={styles.title} data-testid="nextcloud-file-card-title">
          {title}
        </div>
        <div className={styles.badge} data-testid="nextcloud-file-card-badge">
          {t['com.affine.note.nextcloud-file.badge']()}
        </div>
      </div>
      {file && status !== 'unconnected' && status !== 'missing' ? (
        <div className={styles.meta} data-testid="nextcloud-file-card-meta">
          {metaLine(file) || url}
        </div>
      ) : (
        <div className={styles.hint} data-testid="nextcloud-file-card-fallback">
          {status === 'unconnected'
            ? t['com.affine.note.nextcloud-file.unconnected']()
            : status === 'loading'
              ? t['com.affine.note.nextcloud-file.loading']()
              : status === 'missing'
                ? t['com.affine.note.nextcloud-file.missing']()
                : t['com.affine.note.nextcloud-file.fallback']()}
        </div>
      )}
      {file && status === 'missing' ? (
        <div
          className={styles.missing}
          data-testid="nextcloud-file-card-missing"
        >
          {metaLine(file) || file.name}
        </div>
      ) : null}
      <div className={styles.actions}>
        {file && status !== 'unconnected' ? (
          <button
            type="button"
            className={styles.actionButton}
            data-testid="nextcloud-file-card-preview"
            onClick={handlePreview}
          >
            {t['com.affine.database.nextcloud-file.preview']()}
          </button>
        ) : null}
        {file?.webUrl || url ? (
          <a
            className={styles.actionButton}
            data-testid="nextcloud-file-card-open"
            href={file?.webUrl || url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={event => {
              event.stopPropagation();
              if (file) {
                event.preventDefault();
                onOpenInNextcloud(file);
              }
            }}
          >
            {t['com.affine.database.nextcloud-file.open']()}
          </a>
        ) : null}
        {status === 'unconnected' && onConnect ? (
          <Button
            variant="primary"
            data-testid="nextcloud-file-card-connect"
            onClick={event => {
              event.stopPropagation();
              onConnect();
            }}
          >
            {t['com.affine.database.nextcloud-file.connect']()}
          </Button>
        ) : null}
        {onRefresh && status !== 'unconnected' && status !== 'loading' ? (
          <button
            type="button"
            className={styles.actionButton}
            data-testid="nextcloud-file-card-refresh"
            onClick={event => {
              event.stopPropagation();
              event.preventDefault();
              onRefresh();
            }}
          >
            {t['com.affine.note.nextcloud-file.refresh']()}
          </button>
        ) : null}
      </div>
    </div>
  );
};
