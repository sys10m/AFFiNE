export type NextcloudPreviewKind = 'image' | 'pdf' | 'text' | 'unsupported';

const IMAGE_EXTENSIONS = new Set([
  'apng',
  'avif',
  'bmp',
  'gif',
  'ico',
  'jpeg',
  'jpg',
  'png',
  'svg',
  'tif',
  'tiff',
  'webp',
]);

const TEXT_EXTENSIONS = new Set([
  'csv',
  'json',
  'log',
  'md',
  'markdown',
  'txt',
  'xml',
  'yml',
  'yaml',
]);

function extensionOf(name?: string | null) {
  if (!name) {
    return '';
  }
  const index = name.lastIndexOf('.');
  if (index < 0 || index === name.length - 1) {
    return '';
  }
  return name.slice(index + 1).toLowerCase();
}

export function getNextcloudPreviewKind(
  mime?: string | null,
  name?: string | null
): NextcloudPreviewKind {
  const type = (mime ?? '').toLowerCase();
  const ext = extensionOf(name);

  if (type.startsWith('image/') || IMAGE_EXTENSIONS.has(ext)) {
    return 'image';
  }
  if (type === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    type.startsWith('text/') ||
    type === 'application/json' ||
    type === 'application/xml' ||
    type.endsWith('+json') ||
    type.endsWith('+xml') ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  return 'unsupported';
}

export function canPreviewNextcloudFile(
  mime?: string | null,
  name?: string | null
) {
  return getNextcloudPreviewKind(mime, name) !== 'unsupported';
}
