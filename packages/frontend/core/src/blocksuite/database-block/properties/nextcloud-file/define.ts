import { propertyType, t } from '@blocksuite/affine/blocks/database';
import zod from 'zod';

import {
  NextcloudFileCellJsonValueTypeSchema,
  type NextcloudFileCellRawValueType,
  NextcloudFileCellRawValueTypeSchema,
  normalizeNextcloudFileRef,
} from './schema';

export type {
  NextcloudFileCellJsonValueType,
  NextcloudFileCellRawValueType,
  NextcloudFileRefValue,
} from './schema';
export {
  NextcloudFileCellJsonValueTypeSchema,
  NextcloudFileCellRawValueTypeSchema,
  NextcloudFileRefSchema,
  normalizeNextcloudFileRef,
} from './schema';

export const nextcloudFileColumnType = propertyType('nextcloud-file');

export const nextcloudFilePropertyModelConfig =
  nextcloudFileColumnType.modelConfig({
    name: 'Nextcloud File',
    propertyData: {
      schema: zod.object({}),
      default: () => ({}),
    },
    rawValue: {
      schema: NextcloudFileCellRawValueTypeSchema,
      default: () => [] as NextcloudFileCellRawValueType,
      fromString: () => ({
        value: [],
      }),
      toString: ({ value }) =>
        (value ?? []).map(file => file.name).join(',') ?? '',
      toJson: ({ value }) =>
        (value ?? []).map(file => normalizeNextcloudFileRef(file)),
      fromJson: ({ value }) =>
        (value ?? []).map(file => normalizeNextcloudFileRef(file)),
    },
    jsonValue: {
      schema: NextcloudFileCellJsonValueTypeSchema,
      type: () => t.array.instance(t.unknown.instance()),
      isEmpty: ({ value }) => value.length === 0,
    },
  });
