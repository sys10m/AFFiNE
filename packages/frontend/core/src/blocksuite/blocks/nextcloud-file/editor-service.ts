import { NEXTCLOUD_INTEGRATION_SCROLL_ANCHOR } from '@affine/core/desktop/dialogs/setting/navigation-constants';
import { WorkspaceDialogService } from '@affine/core/modules/dialogs';
import { NextcloudService } from '@affine/core/modules/integration/services/nextcloud';
import type { NextcloudAccount } from '@affine/core/modules/integration/types/nextcloud';
import {
  isNextcloudFileUrlShape,
  matchNextcloudFileUrl,
} from '@affine/core/modules/integration/utils/nextcloud-file-url';
import { PeekViewService } from '@affine/core/modules/peek-view';
import { createIdentifier } from '@blocksuite/global/di';
import type { FrameworkProvider } from '@toeverything/infra';

export type NextcloudEditorBridge = {
  framework: FrameworkProvider;
  nextcloud: NextcloudService;
  peekView: PeekViewService;
  getAccounts: () => NextcloudAccount[];
  ensureAccounts: () => Promise<NextcloudAccount[]>;
  matchesUrl: (url: string) => boolean;
  openSettings: () => void;
};

export const NextcloudEditorBridgeIdentifier =
  createIdentifier<NextcloudEditorBridge>('AffineNextcloudEditorBridge');

export function createNextcloudEditorBridge(
  framework: FrameworkProvider
): NextcloudEditorBridge {
  const nextcloud = framework.get(NextcloudService);
  const peekView = framework.get(PeekViewService);
  const workspaceDialogService = framework.get(WorkspaceDialogService);

  return {
    framework,
    nextcloud,
    peekView,
    getAccounts: () => nextcloud.accounts$.value,
    ensureAccounts: async () => {
      if (nextcloud.accounts$.value.length > 0) {
        return nextcloud.accounts$.value;
      }
      return await nextcloud.listAccounts();
    },
    matchesUrl: url => {
      if (!isNextcloudFileUrlShape(url)) {
        return false;
      }
      const accounts = nextcloud.accounts$.value;
      if (accounts.length === 0) {
        return true;
      }
      return !!matchNextcloudFileUrl(url, accounts);
    },
    openSettings: () => {
      workspaceDialogService.open('setting', {
        activeTab: 'workspace:integrations',
        scrollAnchor: NEXTCLOUD_INTEGRATION_SCROLL_ANCHOR,
      });
    },
  };
}
