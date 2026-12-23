import type { NextcloudFileRef } from '@affine/core/modules/integration/types/nextcloud';
import type { BlockStdScope } from '@blocksuite/affine/std';
import type { BlockModel } from '@blocksuite/affine/store';

import { NextcloudFileBlockFlavour } from './model';

export function nextcloudFileBlockProps(
  file: NextcloudFileRef,
  url = file.webUrl
) {
  return {
    style: 'citation' as const,
    url: url || file.webUrl,
    accountId: file.accountId,
    fileId: file.fileId,
    path: file.path,
    name: file.name,
    mime: file.mime,
    size: file.size,
    etag: file.etag,
    webUrl: file.webUrl || url,
    caption: null,
    footnoteIdentifier: null,
  };
}

export function insertNextcloudFileCard(
  std: BlockStdScope,
  file: NextcloudFileRef,
  options?: {
    url?: string;
    target?: BlockModel | null;
  }
) {
  const store = std.store;
  const target = options?.target ?? null;
  const parent = target ? store.getParent(target) : store.root;
  if (!parent) {
    return null;
  }

  const index = target
    ? parent.children.indexOf(target) + 1
    : parent.children.length;

  const blockId = store.addBlock(
    NextcloudFileBlockFlavour as never,
    nextcloudFileBlockProps(file, options?.url),
    parent,
    index
  );

  if (
    target &&
    target.flavour === 'affine:paragraph' &&
    target.text?.length === 0
  ) {
    store.deleteBlock(target);
  }

  return blockId;
}

export function insertNextcloudFileCards(
  std: BlockStdScope,
  files: NextcloudFileRef[],
  target?: BlockModel | null
) {
  const ids: string[] = [];
  let anchor = target ?? null;
  for (const file of files) {
    const blockId = insertNextcloudFileCard(std, file, { target: anchor });
    if (!blockId) {
      continue;
    }
    ids.push(blockId);
    anchor = std.store.getBlock(blockId)?.model ?? anchor;
  }
  return ids;
}

export function insertUnresolvedNextcloudFileCard(
  std: BlockStdScope,
  url: string,
  target?: BlockModel | null
) {
  return insertNextcloudFileCard(
    std,
    {
      accountId: '',
      fileId: '',
      path: '',
      name: url,
      mime: null,
      size: null,
      etag: null,
      webUrl: url,
    },
    { url, target }
  );
}
