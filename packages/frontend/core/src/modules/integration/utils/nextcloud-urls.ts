export function nextcloudContentPath(accountId: string, fileId: string) {
  return `/api/nextcloud/accounts/${encodeURIComponent(accountId)}/files/${encodeURIComponent(fileId)}/content`;
}

export function nextcloudPreviewPath(accountId: string, fileId: string) {
  return `/api/nextcloud/accounts/${encodeURIComponent(accountId)}/files/${encodeURIComponent(fileId)}/preview`;
}

export function nextcloudMetaPath(accountId: string, fileId: string) {
  return `/api/nextcloud/accounts/${encodeURIComponent(accountId)}/files/${encodeURIComponent(fileId)}/meta`;
}

export function nextcloudFilesPath(
  accountId: string,
  query?: { path?: string; q?: string }
) {
  const params = new URLSearchParams();
  if (query?.path) {
    params.set('path', query.path);
  }
  if (query?.q) {
    params.set('q', query.q);
  }
  const suffix = params.toString();
  return `/api/nextcloud/accounts/${encodeURIComponent(accountId)}/files${
    suffix ? `?${suffix}` : ''
  }`;
}

export function nextcloudUploadPath(
  accountId: string,
  filename: string,
  path?: string
) {
  const params = new URLSearchParams({ filename });
  if (path) {
    params.set('path', path);
  }
  return `/api/nextcloud/accounts/${encodeURIComponent(accountId)}/upload?${params}`;
}

export function toAbsoluteServerUrl(baseUrl: string, path: string) {
  return new URL(path, baseUrl).toString();
}
