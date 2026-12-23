import type { NextcloudFileRef } from '@affine/core/modules/integration/types/nextcloud';
import { FileIcon } from '@blocksuite/icons/rc';
import { filesize } from 'filesize';
import type { MouseEvent } from 'react';

import * as styles from './style.css';

function fileTooltip(file: NextcloudFileRef) {
  const parts = [file.name];
  if (file.mime) {
    parts.push(file.mime);
  }
  if (typeof file.size === 'number') {
    parts.push(filesize(file.size, { standard: 'jedec' }));
  }
  return parts.join(' · ');
}

export const NextcloudFileChip = ({
  file,
  missing,
  missingLabel,
  onPreview,
}: {
  file: NextcloudFileRef;
  missing?: boolean;
  missingLabel?: string;
  onPreview: (file: NextcloudFileRef) => void;
}) => {
  return (
    <div
      className={`${styles.chip} ${missing ? styles.chipMissing : ''}`}
      title={
        missing && missingLabel
          ? `${fileTooltip(file)} · ${missingLabel}`
          : fileTooltip(file)
      }
      data-testid={`nextcloud-file-chip-${file.fileId}`}
      data-missing={missing ? 'true' : undefined}
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        event.preventDefault();
        onPreview(file);
      }}
    >
      <FileIcon className={styles.iconPrimary} width={14} height={14} />
      <span className={styles.chipName}>{file.name}</span>
      {missing ? (
        <span
          className={styles.chipMissingLabel}
          data-testid={`nextcloud-file-chip-missing-${file.fileId}`}
        >
          {missingLabel}
        </span>
      ) : null}
    </div>
  );
};
