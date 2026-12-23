import {
  EmbedOptionConfig,
  type EmbedOptions,
} from '@blocksuite/affine/shared/services';

import { nextcloudFileUrlRegex } from '../../../modules/integration/utils/nextcloud-file-url';
import type { NextcloudEditorBridge } from './editor-service';
import { NextcloudFileBlockFlavour, NextcloudFileBlockStyles } from './model';

export function createNextcloudEmbedOptions(
  bridge: NextcloudEditorBridge
): EmbedOptions {
  return {
    flavour: NextcloudFileBlockFlavour,
    urlRegex: nextcloudFileUrlRegex,
    styles: [...NextcloudFileBlockStyles],
    viewType: 'card',
    matchUrl: url => bridge.matchesUrl(url),
  };
}

export function NextcloudEmbedOptionConfig(bridge: NextcloudEditorBridge) {
  return EmbedOptionConfig(createNextcloudEmbedOptions(bridge));
}
