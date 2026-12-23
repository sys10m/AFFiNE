import { isNextcloudFileUrlShape } from '@affine/core/modules/integration/utils/nextcloud-file-url';
import { LifeCycleWatcher } from '@blocksuite/affine/std';
import { TextSelection } from '@blocksuite/std';

import { NextcloudEditorBridgeIdentifier } from './editor-service';
import {
  insertNextcloudFileCard,
  insertUnresolvedNextcloudFileCard,
} from './insert';
import { resolveNextcloudFileFromUrl } from './resolve';

export class NextcloudFilePasteWatcher extends LifeCycleWatcher {
  static override readonly key = 'nextcloud-file-paste-watcher';

  private readonly _onPaste = (event: ClipboardEvent) => {
    if (this.std.store.readonly) {
      return;
    }
    const text = event.clipboardData?.getData('text/plain')?.trim();
    if (!text || /\s/.test(text) || !isNextcloudFileUrlShape(text)) {
      return;
    }

    const bridge = this.std.getOptional(NextcloudEditorBridgeIdentifier);
    if (!bridge) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    this.handlePaste(text).catch(err => {
      console.error('Failed to paste Nextcloud file URL', err);
      this.insertPlainUrl(text);
    });
  };

  private currentSelection() {
    return this.std.selection.find(TextSelection);
  }

  private currentTarget() {
    const selection = this.currentSelection();
    if (!selection) {
      return null;
    }
    return this.std.store.getBlock(selection.from.blockId)?.model ?? null;
  }

  private async handlePaste(url: string) {
    const bridge = this.std.getOptional(NextcloudEditorBridgeIdentifier);
    if (!bridge) {
      this.insertPlainUrl(url);
      return;
    }

    const target = this.currentTarget();
    const accounts = await bridge.ensureAccounts();
    const result = await resolveNextcloudFileFromUrl(
      url,
      accounts,
      bridge.nextcloud
    );

    if (result.status === 'unmatched') {
      this.insertPlainUrl(url);
      return;
    }

    if (result.status === 'unconnected') {
      insertUnresolvedNextcloudFileCard(this.std, url, target);
      return;
    }

    insertNextcloudFileCard(this.std, result.file, { url, target });
  }

  private insertPlainUrl(url: string) {
    const selection = this.currentSelection();
    if (!selection) {
      return;
    }
    const model = this.std.store.getBlock(selection.from.blockId)?.model;
    model?.text?.insert(url, selection.from.index);
  }

  override mounted() {
    super.mounted();
    this.std.host.addEventListener('paste', this._onPaste, true);
    const bridge = this.std.getOptional(NextcloudEditorBridgeIdentifier);
    bridge?.ensureAccounts().catch(() => undefined);
  }

  override unmounted() {
    this.std.host.removeEventListener('paste', this._onPaste, true);
    super.unmounted();
  }
}
