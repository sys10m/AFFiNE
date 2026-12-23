import { notify, Popover, uniReactRoot } from '@affine/component';
import { Button } from '@affine/component/ui/button';
import { Menu, MenuItem } from '@affine/component/ui/menu';
import { WorkspaceDialogService } from '@affine/core/modules/dialogs';
import { NextcloudService } from '@affine/core/modules/integration';
import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '@affine/core/modules/integration/types/nextcloud';
import { PeekViewService } from '@affine/core/modules/peek-view/services/peek-view';
import { useI18n } from '@affine/i18n';
import {
  type Cell,
  type CellRenderProps,
  createIcon,
  type DataViewCellLifeCycle,
} from '@blocksuite/affine/blocks/database';
import { openFilesWith } from '@blocksuite/affine/shared/utils';
import {
  DeleteIcon,
  DownloadIcon,
  FileIcon,
  MoreHorizontalIcon,
  OpenInNewIcon,
  PlusIcon,
} from '@blocksuite/icons/rc';
import { computed, type ReadonlySignal } from '@preact/signals-core';
import { useLiveData, useService } from '@toeverything/infra';
import type {
  DragEvent,
  ForwardRefRenderFunction,
  MouseEvent,
  ReactNode,
} from 'react';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';

import { NEXTCLOUD_INTEGRATION_SCROLL_ANCHOR } from '../../../../desktop/dialogs/setting/navigation-constants';
import { useSignalValue } from '../../../../modules/doc-info/utils';
import { CircularProgress } from '../../components/loading';
import { progressIconContainer } from '../../components/loading.css';
import { NextcloudFileChip } from './chips';
import { NextcloudFileCellController } from './controller';
import { nextcloudFilePropertyModelConfig } from './define';
import { parseNextcloudFileCellValue } from './ops';
import { NextcloudFilePicker } from './picker';
import type {
  NextcloudFileCellJsonValueType,
  NextcloudFileCellRawValueType,
} from './schema';
import * as styles from './style.css';

class NextcloudFileCellManager {
  private readonly cell: Cell<
    NextcloudFileCellRawValueType,
    NextcloudFileCellJsonValueType,
    {}
  >;
  readonly selectCurrentCell: (editing: boolean) => void;
  readonly isEditing: ReadonlySignal<boolean>;
  readonly controller: NextcloudFileCellController;

  files = computed(() =>
    parseNextcloudFileCellValue(this.cell.value$.value ?? [])
  );

  get readonly() {
    return this.cell.property.readonly$;
  }

  constructor(
    props: CellRenderProps<
      {},
      NextcloudFileCellRawValueType,
      NextcloudFileCellJsonValueType
    >,
    nextcloud: NextcloudService
  ) {
    this.cell = props.cell;
    this.selectCurrentCell = props.selectCurrentCell;
    this.isEditing = props.isEditing$;
    this.controller = new NextcloudFileCellController(
      () => this.cell.value$.value,
      value => this.cell.valueSet(value),
      nextcloud
    );
  }
}

const NextcloudFileCellComponent: ForwardRefRenderFunction<
  DataViewCellLifeCycle,
  CellRenderProps<
    {},
    NextcloudFileCellRawValueType,
    NextcloudFileCellJsonValueType
  >
> = (props, ref): ReactNode => {
  const t = useI18n();
  const peekView = useService(PeekViewService);
  const nextcloud = useService(NextcloudService);
  const workspaceDialogService = useService(WorkspaceDialogService);
  const accounts = useLiveData(nextcloud.accounts$);
  const manager = useMemo(
    () => new NextcloudFileCellManager(props, nextcloud), // oxlint-disable-line react-hooks-js/preserve-manual-memoization
    [] // oxlint-disable-line react/exhaustive-deps
  );

  const files = useSignalValue(manager.files);
  const isEditing = useSignalValue(manager.isEditing);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const account: NextcloudAccount | undefined = accounts[0];
  const connected = !!account;

  useEffect(() => {
    nextcloud.listAccounts().catch(() => undefined);
  }, [nextcloud]);

  useImperativeHandle(
    ref,
    () => ({
      beforeEnterEditMode: () => true,
      beforeExitEditingMode: () => {},
      afterEnterEditingMode: () => {},
      focusCell: () => true,
      blurCell: () => true,
      forceUpdate: () => {},
    }),
    []
  );

  const openSettings = useCallback(() => {
    workspaceDialogService.open('setting', {
      activeTab: 'workspace:integrations',
      scrollAnchor: NEXTCLOUD_INTEGRATION_SCROLL_ANCHOR,
    });
  }, [workspaceDialogService]);

  const openPreview = useCallback(
    (file: NextcloudFileRef) => {
      peekView.peekView
        .open({
          type: 'nextcloud-file',
          data: { file },
        })
        .catch(err => {
          console.error('Failed to open Nextcloud file preview', err);
          if (file.webUrl) {
            window.open(file.webUrl, '_blank', 'noopener,noreferrer');
          }
        });
    },
    [peekView]
  );

  const openInNextcloud = useCallback((file: NextcloudFileRef) => {
    if (file.webUrl) {
      window.open(file.webUrl, '_blank', 'noopener,noreferrer');
    }
  }, []);

  const downloadFile = useCallback(
    async (file: NextcloudFileRef) => {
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
        notify.error({
          title: t['com.affine.database.nextcloud-file.download-error'](),
        });
      }
    },
    [nextcloud, t]
  );

  const uploadFiles = useCallback(
    async (selected: File[]) => {
      if (!account) {
        setError(t['com.affine.database.nextcloud-file.unconnected']());
        return;
      }
      setUploading(true);
      setError(null);
      try {
        for (const file of selected) {
          await manager.controller.uploadFile(file, account);
        }
      } catch (err) {
        console.error('Failed to upload file to Nextcloud', err);
        const message = t['com.affine.database.nextcloud-file.upload-error']();
        setError(message);
        notify.error({ title: message });
      } finally {
        setUploading(false);
      }
    },
    [account, manager.controller, t]
  );

  const chooseFiles = useCallback(() => {
    openFilesWith()
      .then(selected => {
        if (selected?.length) {
          uploadFiles(selected).catch(() => undefined);
        }
      })
      .catch(err => {
        console.error(err);
      });
  }, [uploadFiles]);

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const dropped = Array.from(event.dataTransfer.files ?? []);
      if (dropped.length) {
        uploadFiles(dropped).catch(() => undefined);
      }
    },
    [uploadFiles]
  );

  const renderUnconnected = () => (
    <div
      className={styles.emptyContainer}
      data-testid="nextcloud-file-unconnected"
    >
      <div className={styles.hint}>
        {t['com.affine.database.nextcloud-file.unconnected']()}
      </div>
      <Button
        variant="primary"
        className={styles.actionButton}
        onClick={openSettings}
      >
        {t['com.affine.database.nextcloud-file.connect']()}
      </Button>
    </div>
  );

  const renderActions = () => (
    <>
      <div
        className={styles.uploadButtonStyle}
        data-testid="nextcloud-file-upload"
        onClick={chooseFiles}
      >
        <PlusIcon className={styles.iconPrimary} width={20} height={20} />
        <span>{t['com.affine.database.nextcloud-file.upload']()}</span>
      </div>
      <div
        className={styles.uploadButtonStyle}
        data-testid="nextcloud-file-pick"
        onClick={() => setPickerOpen(true)}
      >
        <FileIcon className={styles.iconPrimary} width={20} height={20} />
        <span>{t['com.affine.database.nextcloud-file.pick']()}</span>
      </div>
      <div
        className={styles.dropZone}
        data-testid="nextcloud-file-dropzone"
        onDragOver={event => {
          event.preventDefault();
        }}
        onDrop={onDrop}
      >
        {t['com.affine.database.nextcloud-file.drop']()}
      </div>
    </>
  );

  const renderPopoverContent = () => {
    if (!connected) {
      return renderUnconnected();
    }
    if (files.length === 0) {
      return (
        <div data-peek-view-wrapper="true" className={styles.emptyContainer}>
          {uploading ? (
            <div className={progressIconContainer}>
              <CircularProgress progress={60} />
            </div>
          ) : null}
          {renderActions()}
          {error ? <div className={styles.errorText}>{error}</div> : null}
        </div>
      );
    }
    return (
      <div data-peek-view-wrapper="true" className={styles.popoverContainer}>
        <div className={styles.fileListContainer}>
          {files.map(file => (
            <div
              key={`${file.accountId}:${file.fileId}`}
              className={styles.fileItem}
            >
              <div
                className={styles.fileItemContent}
                onClick={() => openPreview(file)}
              >
                <FileIcon
                  className={styles.iconPrimary}
                  width={18}
                  height={18}
                />
                <div className={styles.fileName}>{file.name}</div>
              </div>
              <Menu
                items={
                  <>
                    <MenuItem
                      onClick={() => openPreview(file)}
                      prefixIcon={<FileIcon width={20} height={20} />}
                    >
                      {t['com.affine.database.nextcloud-file.preview']()}
                    </MenuItem>
                    {file.webUrl ? (
                      <MenuItem
                        onClick={() => openInNextcloud(file)}
                        prefixIcon={<OpenInNewIcon width={20} height={20} />}
                      >
                        {t['com.affine.database.nextcloud-file.open']()}
                      </MenuItem>
                    ) : null}
                    <MenuItem
                      onClick={() => {
                        downloadFile(file).catch(() => undefined);
                      }}
                      prefixIcon={<DownloadIcon width={20} height={20} />}
                    >
                      {t['com.affine.database.nextcloud-file.download']()}
                    </MenuItem>
                    <MenuItem
                      onClick={event => {
                        event.stopPropagation();
                        manager.controller.removeFile(file);
                      }}
                      type={'danger'}
                      prefixIcon={<DeleteIcon width={20} height={20} />}
                    >
                      {t['com.affine.database.nextcloud-file.remove']()}
                    </MenuItem>
                  </>
                }
                rootOptions={{ modal: false }}
              >
                <div
                  className={styles.menuButton}
                  data-testid={`nextcloud-file-remove-${file.fileId}`}
                  onClick={(event: MouseEvent) => {
                    event.stopPropagation();
                    event.preventDefault();
                  }}
                >
                  <MoreHorizontalIcon width={16} height={16} />
                </div>
              </Menu>
            </div>
          ))}
        </div>
        <div className={styles.uploadContainer}>{renderActions()}</div>
        {error ? <div className={styles.errorText}>{error}</div> : null}
      </div>
    );
  };

  return (
    <div style={{ overflow: 'hidden' }}>
      <Popover
        open={isEditing}
        onOpenChange={open => {
          manager.selectCurrentCell(open);
        }}
        contentOptions={{
          className: styles.popoverContent,
        }}
        content={renderPopoverContent()}
      >
        <div></div>
      </Popover>
      <div className={styles.cellContainer}>
        {files.map(file => (
          <NextcloudFileChip
            key={`${file.accountId}:${file.fileId}`}
            file={file}
            onPreview={openPreview}
          />
        ))}
      </div>
      <NextcloudFilePicker
        open={pickerOpen}
        accountId={account?.id ?? null}
        connected={connected}
        client={nextcloud}
        onClose={() => setPickerOpen(false)}
        onSelect={selected => {
          manager.controller.appendFiles(selected);
        }}
        onConnect={openSettings}
      />
    </div>
  );
};

const NextcloudFileCell = forwardRef(NextcloudFileCellComponent);

export const nextcloudFilePropertyConfig =
  nextcloudFilePropertyModelConfig.createPropertyMeta({
    icon: createIcon('FileIcon'),
    cellRenderer: {
      view: uniReactRoot.createUniComponent(NextcloudFileCell),
    },
  });
