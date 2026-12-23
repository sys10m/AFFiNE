import { uniReactRoot } from '@affine/component';
import type { NextcloudFileRef } from '@affine/core/modules/integration/types/nextcloud';
import { BlockComponent } from '@blocksuite/affine/std';
import { html } from 'lit';

import { NextcloudFileCard, type NextcloudFileCardStatus } from './card';
import { NextcloudEditorBridgeIdentifier } from './editor-service';
import type { NextcloudFileBlockModel } from './model';
import { refreshNextcloudCardFile } from './refresh';
import { fileRefFromBlockProps, resolveNextcloudFileFromUrl } from './resolve';

const renderCard = uniReactRoot.createUniComponent(NextcloudFileCard);

export class NextcloudFileBlockComponent extends BlockComponent<NextcloudFileBlockModel> {
  private _unmount: (() => void) | null = null;
  private _update:
    | ((props: Parameters<typeof NextcloudFileCard>[0]) => void)
    | null = null;
  private _status: NextcloudFileCardStatus = 'loading';
  private _resolving = false;

  private get bridge() {
    return this.std.getOptional(NextcloudEditorBridgeIdentifier);
  }

  private get file(): NextcloudFileRef | null {
    return fileRefFromBlockProps(this.model.props);
  }

  private cardProps() {
    const file = this.file;
    const url = this.model.props.url || file?.webUrl || '';
    return {
      file,
      url,
      status: this._status,
      onPreview: (next: NextcloudFileRef) => this.openPreview(next),
      onOpenInNextcloud: (next: NextcloudFileRef) => this.openInNextcloud(next),
      onConnect: () => this.bridge?.openSettings(),
      onRefresh: () => {
        this.refreshMeta(true).catch(() => undefined);
      },
    };
  }

  private syncCard() {
    this._update?.(this.cardProps());
  }

  private openPreview(file: NextcloudFileRef) {
    this.refreshMeta(false)
      .catch(() => undefined)
      .finally(() => {
        const next = this.file ?? file;
        const peekView = this.bridge?.peekView;
        if (!peekView) {
          this.openInNextcloud(next);
          return;
        }
        peekView.peekView
          .open({
            type: 'nextcloud-file',
            data: { file: next },
          })
          .catch(err => {
            console.error('Failed to open Nextcloud file preview', err);
            this.openInNextcloud(next);
          });
      });
  }

  private openInNextcloud(file: NextcloudFileRef) {
    const url = file.webUrl || this.model.props.url;
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  private applyFile(file: NextcloudFileRef, url?: string) {
    const current = this.file;
    const nextUrl = url || file.webUrl || this.model.props.url;
    if (
      current &&
      current.accountId === file.accountId &&
      current.fileId === file.fileId &&
      current.path === file.path &&
      current.name === file.name &&
      current.mime === file.mime &&
      current.size === file.size &&
      current.etag === file.etag &&
      current.webUrl === file.webUrl &&
      (this.model.props.url || '') === (nextUrl || '')
    ) {
      return;
    }
    this.store.updateBlock(this.model, {
      accountId: file.accountId,
      fileId: file.fileId,
      path: file.path,
      name: file.name,
      mime: file.mime,
      size: file.size,
      etag: file.etag,
      webUrl: file.webUrl,
      url: nextUrl,
    });
  }

  private async refreshMeta(force = false) {
    const file = this.file;
    const bridge = this.bridge;
    if (!file || !bridge) {
      return;
    }
    const outcome = await refreshNextcloudCardFile(file, bridge.nextcloud, {
      force,
    });
    if (outcome.status === 'missing') {
      this._status = 'missing';
      this.syncCard();
      return;
    }
    if (outcome.status === 'updated') {
      this.applyFile(outcome.file);
      this._status = 'ready';
      this.syncCard();
    }
  }

  private async resolveIfNeeded() {
    if (this._resolving) {
      return;
    }
    const bridge = this.bridge;
    const existing = this.file;
    if (existing?.name && existing.path) {
      this._status = 'ready';
      this.syncCard();
      this.refreshMeta(false).catch(() => undefined);
      return;
    }

    const url = this.model.props.url || existing?.webUrl || '';
    if (!url) {
      this._status = existing ? 'fallback' : 'unconnected';
      this.syncCard();
      return;
    }

    if (!bridge) {
      this._status = existing ? 'fallback' : 'unconnected';
      this.syncCard();
      return;
    }

    this._resolving = true;
    this._status = 'loading';
    this.syncCard();
    try {
      const accounts = await bridge.ensureAccounts();
      const result = await resolveNextcloudFileFromUrl(
        url,
        accounts,
        bridge.nextcloud
      );
      if (result.status === 'unconnected') {
        this._status = 'unconnected';
      } else if (result.status === 'unmatched') {
        this._status = 'fallback';
      } else if (result.status === 'fallback') {
        this.applyFile(result.file, url);
        this._status = 'fallback';
      } else {
        this.applyFile(result.file, url);
        this._status = 'ready';
        this.refreshMeta(false).catch(() => undefined);
      }
    } catch (err) {
      console.error('Failed to resolve Nextcloud note card', err);
      this._status = 'fallback';
    } finally {
      this._resolving = false;
      this.syncCard();
    }
  }

  override connectedCallback() {
    super.connectedCallback();
    this.contentEditable = 'false';
    this.disposables.add(
      this.model.propsUpdated.subscribe(() => {
        this.syncCard();
      })
    );
  }

  override firstUpdated(changedProperties: Map<string, unknown>) {
    super.firstUpdated(changedProperties);
    const root = this.querySelector('[data-nextcloud-card-root]');
    if (!(root instanceof HTMLElement)) {
      return;
    }
    const mounted = renderCard(root, this.cardProps(), () => undefined);
    this._unmount = mounted.unmount;
    this._update = mounted.update;
    this.resolveIfNeeded().catch(() => undefined);
  }

  override disconnectedCallback() {
    this._unmount?.();
    this._unmount = null;
    this._update = null;
    super.disconnectedCallback();
  }

  override renderBlock() {
    return html`<div data-nextcloud-card-root></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'affine-embed-nextcloud': NextcloudFileBlockComponent;
  }
}
