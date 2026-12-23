import type { NextcloudFileRef } from '../../../../modules/integration/types/nextcloud';
import {
  NextcloudFileCellRawValueTypeSchema,
  type NextcloudFileRefValue,
  normalizeNextcloudFileRef,
} from './schema';

export function nextcloudFileKey(
  file: Pick<NextcloudFileRef, 'accountId' | 'fileId'>
) {
  return `${file.accountId}:${file.fileId}`;
}

export function parseNextcloudFileCellValue(
  value: unknown
): NextcloudFileRef[] {
  const parsed = NextcloudFileCellRawValueTypeSchema.safeParse(value ?? []);
  if (!parsed.success) {
    return [];
  }
  return parsed.data.map(file => normalizeNextcloudFileRef(file));
}

export function appendNextcloudFiles(
  current: NextcloudFileRefValue[] | null | undefined,
  incoming: Array<NextcloudFileRefValue | NextcloudFileRef>
): NextcloudFileRef[] {
  const next = parseNextcloudFileCellValue(current);
  const seen = new Set(next.map(nextcloudFileKey));
  for (const file of incoming) {
    const normalized = normalizeNextcloudFileRef(file);
    const key = nextcloudFileKey(normalized);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    next.push(normalized);
  }
  return next;
}

export function removeNextcloudFile(
  current: NextcloudFileRefValue[] | null | undefined,
  file: Pick<NextcloudFileRef, 'accountId' | 'fileId'>
): NextcloudFileRef[] {
  const key = nextcloudFileKey(file);
  return parseNextcloudFileCellValue(current).filter(
    item => nextcloudFileKey(item) !== key
  );
}

export function replaceNextcloudFile(
  current: NextcloudFileRefValue[] | null | undefined,
  file: NextcloudFileRefValue | NextcloudFileRef
): NextcloudFileRef[] {
  const normalized = normalizeNextcloudFileRef(file);
  const key = nextcloudFileKey(normalized);
  return parseNextcloudFileCellValue(current).map(item =>
    nextcloudFileKey(item) === key ? normalized : item
  );
}
