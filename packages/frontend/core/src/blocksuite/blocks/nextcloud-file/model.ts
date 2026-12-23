import {
  type GfxCommonBlockProps,
  GfxCompatible,
} from '@blocksuite/affine/std/gfx';
import {
  BlockModel,
  BlockSchemaExtension,
  defineBlockSchema,
} from '@blocksuite/affine/store';

export const NextcloudFileBlockFlavour = 'affine:embed-nextcloud';

export const NextcloudFileBlockStyles = [
  'citation',
  'horizontal',
  'list',
] as const;

export type NextcloudFileBlockProps = {
  style: (typeof NextcloudFileBlockStyles)[number];
  url: string;
  accountId: string;
  fileId: string;
  path: string;
  name: string;
  mime: string | null;
  size: number | null;
  etag: string | null;
  webUrl: string;
  caption: string | null;
  footnoteIdentifier: string | null;
} & Omit<GfxCommonBlockProps, 'scale'>;

const defaultProps: NextcloudFileBlockProps = {
  style: 'citation',
  url: '',
  accountId: '',
  fileId: '',
  path: '',
  name: '',
  mime: null,
  size: null,
  etag: null,
  webUrl: '',
  caption: null,
  footnoteIdentifier: null,
  index: 'a0',
  xywh: '[0,0,0,0]',
  lockedBySelf: false,
  rotate: 0,
};

export const NextcloudFileBlockSchema = defineBlockSchema({
  flavour: NextcloudFileBlockFlavour,
  props: (): NextcloudFileBlockProps => defaultProps,
  metadata: {
    version: 1,
    role: 'content',
    parent: [
      'affine:note',
      'affine:surface',
      'affine:edgeless-text',
      'affine:paragraph',
      'affine:list',
    ],
  },
  toModel: () => new NextcloudFileBlockModel(),
});

export const NextcloudFileBlockSchemaExtension = BlockSchemaExtension(
  NextcloudFileBlockSchema
);

export class NextcloudFileBlockModel extends GfxCompatible<NextcloudFileBlockProps>(
  BlockModel
) {}
