import type { SlashMenuConfig } from '@blocksuite/affine/widgets/slash-menu';
import { FileIcon } from '@blocksuite/icons/lit';

import { NextcloudEditorBridgeIdentifier } from './editor-service';
import { insertNextcloudFileCards } from './insert';
import { openNextcloudSlashPicker } from './open-picker';

export const nextcloudSlashMenuConfig: SlashMenuConfig = {
  items: [
    {
      name: 'Nextcloud file',
      description: 'Cite a file from Nextcloud.',
      icon: FileIcon(),
      searchAlias: ['nextcloud', 'file', 'cite'],
      group: '4_Content & Media@3',
      action: ({ std, model }) => {
        const bridge = std.getOptional(NextcloudEditorBridgeIdentifier);
        if (!bridge) {
          return;
        }

        const insert = () => {
          openNextcloudSlashPicker({
            onConnect: () => bridge.openSettings(),
            onSelect: files => {
              insertNextcloudFileCards(std, files, model);
            },
          });
        };

        bridge
          .ensureAccounts()
          .then(accounts => {
            if (accounts.length === 0) {
              bridge.openSettings();
            }
            insert();
          })
          .catch(() => {
            insert();
          });
      },
    },
  ],
};
