import { describe, expect, test } from 'vitest';

import {
  appendNextcloudFiles,
  parseNextcloudFileCellValue,
  removeNextcloudFile,
  replaceNextcloudFile,
} from './ops';
import { getNextcloudPreviewKind } from './preview';
import {
  NextcloudFileCellJsonValueTypeSchema,
  NextcloudFileCellRawValueTypeSchema,
  NextcloudFileRefSchema,
  normalizeNextcloudFileRef,
} from './schema';

const sampleFile = {
  accountId: 'acc-1',
  fileId: '42',
  path: '/AFFiNE/report.pdf',
  name: 'report.pdf',
  mime: 'application/pdf',
  size: 2048,
  etag: '"abc"',
  webUrl: 'https://cloud.example.com/f/42',
};

describe('nextcloud-file property definition', () => {
  test('accepts NextcloudFileRef arrays and rejects invalid cell values', () => {
    expect(NextcloudFileRefSchema.parse(sampleFile).fileId).toBe('42');
    expect(
      NextcloudFileCellRawValueTypeSchema.parse([sampleFile])
    ).toHaveLength(1);
    expect(
      NextcloudFileCellJsonValueTypeSchema.safeParse([{ name: 'missing' }])
        .success
    ).toBe(false);
    expect(parseNextcloudFileCellValue(null)).toEqual([]);
    expect(parseNextcloudFileCellValue({ bad: true })).toEqual([]);
  });

  test('serializes NextcloudFileRef metadata without binary payloads', () => {
    const stored = [sampleFile];
    expect(stored.map(file => file.name).join(',')).toBe('report.pdf');
    expect(stored.map(file => normalizeNextcloudFileRef(file))).toEqual([
      normalizeNextcloudFileRef(sampleFile),
    ]);
    expect(
      normalizeNextcloudFileRef({
        accountId: 'acc-1',
        fileId: '7',
        path: '/notes.txt',
        name: 'notes.txt',
      })
    ).toEqual({
      accountId: 'acc-1',
      fileId: '7',
      path: '/notes.txt',
      name: 'notes.txt',
      mime: null,
      size: null,
      etag: null,
      webUrl: '',
    });
  });

  test('appends unique file refs and removes by accountId/fileId', () => {
    const first = appendNextcloudFiles([], [sampleFile]);
    expect(first).toHaveLength(1);
    const deduped = appendNextcloudFiles(first, [
      sampleFile,
      { ...sampleFile, fileId: '99', name: 'notes.txt', mime: 'text/plain' },
    ]);
    expect(deduped.map(file => file.fileId)).toEqual(['42', '99']);
    expect(
      removeNextcloudFile(deduped, sampleFile).map(file => file.fileId)
    ).toEqual(['99']);
    expect(
      replaceNextcloudFile(deduped, {
        ...sampleFile,
        name: 'renamed.pdf',
        path: '/AFFiNE/renamed.pdf',
      }).map(file => file.name)
    ).toEqual(['renamed.pdf', 'notes.txt']);
  });

  test('classifies preview kinds from mime type and filename', () => {
    expect(getNextcloudPreviewKind('image/png', 'photo.png')).toBe('image');
    expect(getNextcloudPreviewKind('application/pdf', 'report.pdf')).toBe(
      'pdf'
    );
    expect(getNextcloudPreviewKind('text/plain', 'notes.txt')).toBe('text');
    expect(getNextcloudPreviewKind('application/zip', 'archive.zip')).toBe(
      'unsupported'
    );
  });
});
