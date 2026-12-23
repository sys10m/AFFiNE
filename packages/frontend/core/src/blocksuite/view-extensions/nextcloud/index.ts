import { NextcloudFileBlockComponent } from '@affine/core/blocksuite/blocks/nextcloud-file/block';
import {
  createNextcloudEditorBridge,
  NextcloudEditorBridgeIdentifier,
} from '@affine/core/blocksuite/blocks/nextcloud-file/editor-service';
import { NextcloudEmbedOptionConfig } from '@affine/core/blocksuite/blocks/nextcloud-file/embed-option';
import { NextcloudFileBlockFlavour } from '@affine/core/blocksuite/blocks/nextcloud-file/model';
import { NextcloudFilePasteWatcher } from '@affine/core/blocksuite/blocks/nextcloud-file/paste-watcher';
import { nextcloudSlashMenuConfig } from '@affine/core/blocksuite/blocks/nextcloud-file/slash-menu';
import {
  type ViewExtensionContext,
  ViewExtensionProvider,
} from '@blocksuite/affine/ext-loader';
import { BlockViewExtension, FlavourExtension } from '@blocksuite/affine/std';
import { SlashMenuConfigExtension } from '@blocksuite/affine/widgets/slash-menu';
import type { Container } from '@blocksuite/global/di';
import { FrameworkProvider } from '@toeverything/infra';
import { literal } from 'lit/static-html.js';
import { z } from 'zod';

const optionsSchema = z.object({
  framework: z.instanceof(FrameworkProvider).optional(),
});

type NextcloudViewOptions = z.infer<typeof optionsSchema>;

export class NextcloudViewExtension extends ViewExtensionProvider<NextcloudViewOptions> {
  override name = 'affine-nextcloud-view';

  override schema = optionsSchema;

  override effect() {
    super.effect();
    if (!customElements.get('affine-embed-nextcloud')) {
      customElements.define(
        'affine-embed-nextcloud',
        NextcloudFileBlockComponent
      );
    }
  }

  override setup(
    context: ViewExtensionContext,
    options?: NextcloudViewOptions
  ) {
    super.setup(context, options);
    const framework = options?.framework;
    if (!framework) {
      return;
    }

    const bridge = createNextcloudEditorBridge(framework);

    context.register([
      FlavourExtension(NextcloudFileBlockFlavour),
      BlockViewExtension(NextcloudFileBlockFlavour, () => {
        return literal`affine-embed-nextcloud`;
      }),
      {
        setup: (di: Container) => {
          di.addValue(NextcloudEditorBridgeIdentifier, bridge);
        },
      },
      NextcloudEmbedOptionConfig(bridge),
      NextcloudFilePasteWatcher,
    ]);

    if (context.scope === 'edgeless' || context.scope === 'page') {
      context.register(
        SlashMenuConfigExtension('nextcloud', nextcloudSlashMenuConfig)
      );
    }
  }
}
