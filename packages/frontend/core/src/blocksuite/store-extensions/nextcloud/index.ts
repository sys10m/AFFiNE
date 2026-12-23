import { NextcloudFileBlockSchemaExtension } from '@affine/core/blocksuite/blocks/nextcloud-file/model';
import {
  type StoreExtensionContext,
  StoreExtensionProvider,
} from '@blocksuite/affine/ext-loader';

export class NextcloudStoreExtension extends StoreExtensionProvider {
  override name = 'affine-nextcloud-store-extensions';

  override setup(context: StoreExtensionContext) {
    super.setup(context);
    context.register(NextcloudFileBlockSchemaExtension);
  }
}
