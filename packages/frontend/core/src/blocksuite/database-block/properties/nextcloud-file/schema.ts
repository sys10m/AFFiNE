import zod from 'zod';

import type { NextcloudFileRef } from '../../../../modules/integration/types/nextcloud';

export const NextcloudFileRefSchema = zod.object({
  accountId: zod.string(),
  fileId: zod.string(),
  path: zod.string(),
  name: zod.string(),
  mime: zod.string().nullable().optional(),
  size: zod.number().nullable().optional(),
  etag: zod.string().nullable().optional(),
  webUrl: zod.string().optional(),
});

export type NextcloudFileRefValue = zod.TypeOf<typeof NextcloudFileRefSchema>;

export const NextcloudFileCellRawValueTypeSchema = zod.array(
  NextcloudFileRefSchema
);
export const NextcloudFileCellJsonValueTypeSchema = zod.array(
  NextcloudFileRefSchema
);

export type NextcloudFileCellRawValueType = zod.TypeOf<
  typeof NextcloudFileCellRawValueTypeSchema
>;
export type NextcloudFileCellJsonValueType = zod.TypeOf<
  typeof NextcloudFileCellJsonValueTypeSchema
>;

export function normalizeNextcloudFileRef(
  file: NextcloudFileRefValue | NextcloudFileRef
): NextcloudFileRef {
  return {
    accountId: file.accountId,
    fileId: file.fileId,
    path: file.path,
    name: file.name,
    mime: file.mime ?? null,
    size: file.size ?? null,
    etag: file.etag ?? null,
    webUrl: file.webUrl ?? '',
  };
}

export const NextcloudFileColumnDataSchema = zod.object({
  defaultFolder: zod.string().optional(),
  accountId: zod.string().optional(),
});

export type NextcloudFileColumnData = zod.TypeOf<
  typeof NextcloudFileColumnDataSchema
>;
