import { Button, Loading } from '@affine/component';
import { NextcloudService } from '@affine/core/modules/integration';
import { useI18n } from '@affine/i18n';
import { useService } from '@toeverything/infra';
import { useEffect, useState } from 'react';

import { getNextcloudPreviewKind } from '../../../../blocksuite/database-block/properties/nextcloud-file/preview';
import * as styles from '../../../../blocksuite/database-block/properties/nextcloud-file/style.css';
import type { NextcloudFileRef } from '../../../integration/types/nextcloud';

export type NextcloudFilePreviewProps = {
  file: NextcloudFileRef;
};

export const NextcloudFilePreviewPeekView = ({
  file,
}: NextcloudFilePreviewProps) => {
  const t = useI18n();
  const previewErrorMessage =
    t['com.affine.database.nextcloud-file.preview-error']();
  const nextcloud = useService(NextcloudService);
  const kind = getNextcloudPreviewKind(file.mime, file.name);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(kind !== 'unsupported');

  useEffect(() => {
    if (kind === 'unsupported') {
      setLoading(false);
      return;
    }
    let revoked: string | null = null;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const load = async () => {
      try {
        if (kind === 'image') {
          try {
            const preview = await nextcloud.fetchPreview(
              file.accountId,
              file.fileId
            );
            if (cancelled) {
              return;
            }
            revoked = URL.createObjectURL(preview);
            setObjectUrl(revoked);
            return;
          } catch {
            // Fall back to the original file content when preview is unavailable.
          }
        }
        const blob = await nextcloud.fetchContent(file.accountId, file.fileId);
        if (cancelled) {
          return;
        }
        if (kind === 'text') {
          setText(await blob.text());
          return;
        }
        revoked = URL.createObjectURL(blob);
        setObjectUrl(revoked);
      } catch (err) {
        console.error('Failed to preview Nextcloud file', err);
        if (!cancelled) {
          setError(previewErrorMessage);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    load().catch(() => undefined);
    return () => {
      cancelled = true;
      if (revoked) {
        URL.revokeObjectURL(revoked);
      }
    };
  }, [file.accountId, file.fileId, kind, nextcloud, previewErrorMessage]);

  const openInNextcloud = () => {
    if (file.webUrl) {
      window.open(file.webUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const download = async () => {
    try {
      const blob = await nextcloud.fetchContent(file.accountId, file.fileId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.name;
      document.body.append(anchor);
      anchor.click();
      setTimeout(() => {
        anchor.remove();
        URL.revokeObjectURL(url);
      }, 100);
    } catch (err) {
      console.error('Failed to download Nextcloud file', err);
    }
  };

  return (
    <div
      className={styles.previewContainer}
      data-testid="nextcloud-file-preview"
    >
      <div className={styles.previewHeader}>
        <div className={styles.previewTitle}>{file.name}</div>
        <div>
          {file.webUrl ? (
            <Button onClick={openInNextcloud}>
              {t['com.affine.database.nextcloud-file.open']()}
            </Button>
          ) : null}
          <Button
            onClick={() => {
              download().catch(() => undefined);
            }}
          >
            {t['com.affine.database.nextcloud-file.download']()}
          </Button>
        </div>
      </div>
      <div className={styles.previewBody}>
        {loading ? <Loading size={24} /> : null}
        {!loading && error ? (
          <div className={styles.previewFallback}>
            <div>{error}</div>
            {file.webUrl ? (
              <Button variant="primary" onClick={openInNextcloud}>
                {t['com.affine.database.nextcloud-file.open']()}
              </Button>
            ) : null}
          </div>
        ) : null}
        {!loading && !error && kind === 'image' && objectUrl ? (
          <img
            className={styles.previewImage}
            src={objectUrl}
            alt={file.name}
          />
        ) : null}
        {!loading && !error && kind === 'pdf' && objectUrl ? (
          <iframe
            className={styles.previewFrame}
            src={objectUrl}
            title={file.name}
          />
        ) : null}
        {!loading && !error && kind === 'text' ? (
          <pre className={styles.previewText}>{text ?? ''}</pre>
        ) : null}
        {!loading && !error && kind === 'unsupported' ? (
          <div className={styles.previewFallback}>
            <div>
              {t['com.affine.database.nextcloud-file.preview-unavailable']()}
            </div>
            {file.webUrl ? (
              <Button variant="primary" onClick={openInNextcloud}>
                {t['com.affine.database.nextcloud-file.open']()}
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  download().catch(() => undefined);
                }}
              >
                {t['com.affine.database.nextcloud-file.download']()}
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
