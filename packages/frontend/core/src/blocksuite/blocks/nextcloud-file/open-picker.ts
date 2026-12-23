import { uniReactRoot } from '@affine/component';
import type { NextcloudFileRef } from '@affine/core/modules/integration/types/nextcloud';

import {
  NextcloudSlashPickerHost,
  type NextcloudSlashPickerHostProps,
} from './picker-host';

const renderPicker = uniReactRoot.createUniComponent(NextcloudSlashPickerHost);

export function openNextcloudSlashPicker(options: {
  onSelect: (files: NextcloudFileRef[]) => void;
  onConnect: () => void;
}) {
  const container = document.createElement('div');
  container.dataset.testid = 'nextcloud-slash-picker-host';
  document.body.append(container);

  let mounted: ReturnType<typeof renderPicker> | null = null;

  const close = () => {
    mounted?.unmount();
    container.remove();
  };

  const props: NextcloudSlashPickerHostProps = {
    open: true,
    onClose: close,
    onSelect: files => {
      options.onSelect(files);
      close();
    },
    onConnect: options.onConnect,
  };

  mounted = renderPicker(container, props, () => undefined);
  return close;
}
