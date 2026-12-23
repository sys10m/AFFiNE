import { escape } from 'lodash-es';

import { GraphqlBadRequest } from '../../base';
import { NextcloudRequestPolicy } from './ssrf';
import type { NextcloudFileRef } from './types';
import {
  buildSearchRequest,
  type DavResource,
  parseDavResources,
  PROPFIND_FILE_PROPS,
} from './xml';

export type NextcloudCredentials = {
  serverUrl: string;
  username: string;
  appPassword: string;
};

export type NextcloudLoginFlowStart = {
  loginUrl: string;
  pollToken: string;
  pollEndpoint: string;
};

export type NextcloudLoginFlowPollResult =
  | { status: 'pending' }
  | {
      status: 'complete';
      serverUrl: string;
      username: string;
      appPassword: string;
    };

const DEFAULT_ROOT_FOLDER = '/AFFiNE';

export const normalizeServerUrl = (serverUrl: string) => {
  const trimmed = serverUrl.trim().replace(/\/+$/, '');
  return trimmed;
};

export const normalizeRootFolder = (rootFolder?: string | null) => {
  const raw = (rootFolder ?? DEFAULT_ROOT_FOLDER).trim() || DEFAULT_ROOT_FOLDER;
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`;
  const collapsed = withSlash.replace(/\/+/g, '/');
  if (collapsed.split('/').includes('..')) {
    throw new GraphqlBadRequest({
      code: 'nextcloud_invalid_path',
      message: 'Nextcloud path is invalid.',
    });
  }
  return collapsed === '/'
    ? DEFAULT_ROOT_FOLDER
    : collapsed.replace(/\/+$/, '');
};

export const normalizeRelativePath = (path?: string | null) => {
  if (!path || path === '/') {
    return '';
  }
  const decoded = path
    .split('/')
    .filter(Boolean)
    .map(segment => {
      if (segment === '.' || segment === '..') {
        throw new GraphqlBadRequest({
          code: 'nextcloud_invalid_path',
          message: 'Nextcloud path is invalid.',
        });
      }
      return segment;
    });
  return decoded.join('/');
};

export const normalizeAbsolutePath = (path: string) => {
  const trimmed = path.trim();
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const collapsed = withSlash.replace(/\/+/g, '/');
  const segments = collapsed.split('/').filter(Boolean);
  if (segments.some(segment => segment === '.' || segment === '..')) {
    throw new GraphqlBadRequest({
      code: 'nextcloud_invalid_path',
      message: 'Nextcloud path is invalid.',
    });
  }
  return segments.length === 0 ? '/' : `/${segments.join('/')}`;
};

export const resolveFolderPath = (rootFolder: string, path?: string | null) => {
  const root = normalizeRootFolder(rootFolder);
  if (!path || path === '/') {
    return root;
  }
  const trimmed = path.trim();
  if (trimmed.startsWith('/')) {
    return normalizeAbsolutePath(trimmed);
  }
  const relative = normalizeRelativePath(trimmed);
  return relative ? `${root}/${relative}` : root;
};

export const encodeDavPath = (path: string) =>
  path
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');

export class NextcloudClient {
  constructor(
    private readonly policy: NextcloudRequestPolicy,
    private readonly credentials: NextcloudCredentials
  ) {}

  get davRootPath() {
    return `/remote.php/dav/files/${encodeURIComponent(this.credentials.username)}`;
  }

  davUrl(userPath: string) {
    const normalized = userPath.startsWith('/') ? userPath : `/${userPath}`;
    return `${normalizeServerUrl(this.credentials.serverUrl)}${this.davRootPath}${encodeDavPath(normalized)}`;
  }

  webUrl(fileId: string) {
    return `${normalizeServerUrl(this.credentials.serverUrl)}/f/${encodeURIComponent(fileId)}`;
  }

  previewUrl(fileId: string) {
    const url = new URL(
      '/core/preview',
      `${normalizeServerUrl(this.credentials.serverUrl)}/`
    );
    url.searchParams.set('fileId', fileId);
    url.searchParams.set('x', '256');
    url.searchParams.set('y', '256');
    url.searchParams.set('a', '1');
    return url.toString();
  }

  async verifyCredentials() {
    const response = await this.request(this.davUrl('/'), {
      method: 'PROPFIND',
      headers: {
        Depth: '0',
        'Content-Type': 'application/xml; charset=utf-8',
      },
      body: PROPFIND_FILE_PROPS,
    });
    if (response.status === 401 || response.status === 403) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_invalid_credentials',
        message: 'Nextcloud credentials were rejected.',
      });
    }
    if (!response.ok && response.status !== 207) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_unavailable',
        message: `Nextcloud WebDAV verification failed (${response.status}).`,
      });
    }
  }

  async ensureFolder(userPath: string) {
    const segments = userPath.split('/').filter(Boolean);
    let current = '';
    for (const segment of segments) {
      current += `/${segment}`;
      const response = await this.request(this.davUrl(current), {
        method: 'MKCOL',
      });
      if (
        response.status === 201 ||
        response.status === 405 ||
        response.status === 409
      ) {
        if (response.status === 409) {
          const parent = await this.propfind(current, 0);
          if (!parent.length) {
            throw new GraphqlBadRequest({
              code: 'nextcloud_mkcol_failed',
              message: `Unable to create Nextcloud folder ${current}.`,
            });
          }
        }
        continue;
      }
      if (!response.ok) {
        throw new GraphqlBadRequest({
          code: 'nextcloud_mkcol_failed',
          message: `Unable to create Nextcloud folder ${current}.`,
        });
      }
    }
  }

  async uploadFile(params: {
    accountId: string;
    rootFolder: string;
    relativePath?: string | null;
    filename: string;
    mime?: string | null;
    body: Buffer;
  }): Promise<NextcloudFileRef> {
    const folderPath = resolveFolderPath(
      params.rootFolder,
      params.relativePath
    );
    await this.ensureFolder(folderPath);
    const filePath = `${folderPath}/${params.filename}`;
    const putResponse = await this.request(this.davUrl(filePath), {
      method: 'PUT',
      headers: {
        'Content-Type': params.mime || 'application/octet-stream',
        Overwrite: 'T',
      },
      body: params.body,
    });
    if (
      !putResponse.ok &&
      putResponse.status !== 201 &&
      putResponse.status !== 204
    ) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_upload_failed',
        message: `Nextcloud upload failed (${putResponse.status}).`,
      });
    }
    const [resource] = await this.propfind(filePath, 0);
    if (!resource?.fileId) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_missing_fileid',
        message: 'Nextcloud did not return a file id for the uploaded file.',
      });
    }
    return this.toFileRef(params.accountId, resource);
  }

  async browse(params: {
    accountId: string;
    rootFolder: string;
    path?: string | null;
  }) {
    const folderPath = resolveFolderPath(params.rootFolder, params.path);
    await this.ensureFolder(folderPath);
    const resources = await this.propfind(folderPath, 1);
    const folders = [];
    const files: NextcloudFileRef[] = [];
    for (const resource of resources) {
      if (resource.path === folderPath || resource.path === `${folderPath}/`) {
        continue;
      }
      if (resource.isFolder) {
        folders.push({
          path: resource.path,
          name: resource.name,
          isFolder: true as const,
        });
        continue;
      }
      if (!resource.fileId) {
        continue;
      }
      files.push(this.toFileRef(params.accountId, resource));
    }
    return { path: folderPath, folders, files };
  }

  async search(params: {
    accountId: string;
    rootFolder: string;
    query: string;
  }) {
    const rootFolder = normalizeRootFolder(params.rootFolder);
    const scopeHref = `${this.davRootPath}${encodeDavPath(rootFolder)}`;
    const like = `%${params.query.replace(/[%_]/g, '\\$&')}%`;
    const body = buildSearchRequest({
      scopeHref,
      whereXml: `<d:like>
        <d:prop><d:displayname /></d:prop>
        <d:literal>${escape(like)}</d:literal>
      </d:like>`,
    });
    const response = await this.request(
      `${normalizeServerUrl(this.credentials.serverUrl)}/remote.php/dav/`,
      {
        method: 'SEARCH',
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
        },
        body,
      }
    );
    if (response.status === 405 || response.status === 501) {
      return await this.searchByListing(params);
    }
    const xml = await response.text();
    if (!response.ok && response.status !== 207) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_search_failed',
        message: `Nextcloud search failed (${response.status}).`,
      });
    }
    return this.resourcesToBrowseResult(
      params.accountId,
      rootFolder,
      parseDavResources(xml, this.davRootPath)
    );
  }

  async resolveByFileId(params: {
    accountId: string;
    fileId: string;
  }): Promise<NextcloudFileRef> {
    const body = buildSearchRequest({
      scopeHref: `${this.davRootPath}/`,
      whereXml: `<d:eq>
        <d:prop><oc:fileid /></d:prop>
        <d:literal>${escape(params.fileId)}</d:literal>
      </d:eq>`,
    });
    const response = await this.request(
      `${normalizeServerUrl(this.credentials.serverUrl)}/remote.php/dav/`,
      {
        method: 'SEARCH',
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
        },
        body,
      }
    );
    const xml = await response.text();
    if (!response.ok && response.status !== 207) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_file_not_found',
        message: 'Nextcloud file could not be resolved.',
      });
    }
    const match = parseDavResources(xml, this.davRootPath).find(
      resource => resource.fileId === params.fileId
    );
    if (!match) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_file_not_found',
        message: 'Nextcloud file could not be resolved.',
      });
    }
    return this.toFileRef(params.accountId, match);
  }

  async download(fileId: string) {
    const meta = await this.resolveByFileId({
      accountId: '',
      fileId,
    });
    const response = await this.request(this.davUrl(meta.path), {
      method: 'GET',
    });
    if (!response.ok) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_download_failed',
        message: `Nextcloud download failed (${response.status}).`,
      });
    }
    return { meta, response };
  }

  async preview(fileId: string) {
    const response = await this.request(this.previewUrl(fileId), {
      method: 'GET',
    });
    if (!response.ok) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_preview_failed',
        message: `Nextcloud preview failed (${response.status}).`,
      });
    }
    return response;
  }

  async propfind(userPath: string, depth: 0 | 1) {
    const response = await this.request(this.davUrl(userPath), {
      method: 'PROPFIND',
      headers: {
        Depth: String(depth),
        'Content-Type': 'application/xml; charset=utf-8',
      },
      body: PROPFIND_FILE_PROPS,
    });
    const xml = await response.text();
    if (!response.ok && response.status !== 207) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_propfind_failed',
        message: `Nextcloud PROPFIND failed (${response.status}).`,
      });
    }
    return parseDavResources(xml, this.davRootPath);
  }

  private async searchByListing(params: {
    accountId: string;
    rootFolder: string;
    query: string;
  }) {
    const rootFolder = normalizeRootFolder(params.rootFolder);
    const needle = params.query.toLowerCase();
    const files: NextcloudFileRef[] = [];
    const folders: Array<{ path: string; name: string; isFolder: true }> = [];
    const walk = async (folderPath: string) => {
      const resources = await this.propfind(folderPath, 1);
      for (const resource of resources) {
        if (
          resource.path === folderPath ||
          resource.path === `${folderPath}/`
        ) {
          continue;
        }
        if (resource.name.toLowerCase().includes(needle)) {
          if (resource.isFolder) {
            folders.push({
              path: resource.path,
              name: resource.name,
              isFolder: true,
            });
          } else if (resource.fileId) {
            files.push(this.toFileRef(params.accountId, resource));
          }
        }
        if (resource.isFolder) {
          await walk(resource.path);
        }
      }
    };
    await walk(rootFolder);
    return { path: rootFolder, folders, files };
  }

  private resourcesToBrowseResult(
    accountId: string,
    path: string,
    resources: DavResource[]
  ) {
    const folders = [];
    const files: NextcloudFileRef[] = [];
    for (const resource of resources) {
      if (resource.isFolder) {
        folders.push({
          path: resource.path,
          name: resource.name,
          isFolder: true as const,
        });
        continue;
      }
      if (!resource.fileId) {
        continue;
      }
      files.push(this.toFileRef(accountId, resource));
    }
    return { path, folders, files };
  }

  private toFileRef(
    accountId: string,
    resource: DavResource
  ): NextcloudFileRef {
    const fileId = resource.fileId ?? '';
    return {
      accountId,
      fileId,
      path: resource.path,
      name: resource.name,
      mime: resource.mime,
      size: resource.size,
      etag: resource.etag,
      webUrl: this.webUrl(fileId),
    };
  }

  private authHeader() {
    return `Basic ${Buffer.from(
      `${this.credentials.username}:${this.credentials.appPassword}`
    ).toString('base64')}`;
  }

  private async request(url: string, init: RequestInit) {
    const headers = new Headers(init.headers);
    headers.set('Authorization', this.authHeader());
    return await this.policy.fetch(url, { ...init, headers });
  }
}

export async function startNextcloudLoginFlow(
  policy: NextcloudRequestPolicy,
  serverUrl: string
): Promise<NextcloudLoginFlowStart> {
  const url = `${normalizeServerUrl(serverUrl)}/index.php/login/v2`;
  const response = await policy.fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  const text = await response.text();
  if (!response.ok) {
    throw new GraphqlBadRequest({
      code: 'nextcloud_login_flow_failed',
      message: 'Unable to start Nextcloud Login Flow v2.',
    });
  }
  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new GraphqlBadRequest({
      code: 'nextcloud_login_flow_failed',
      message: 'Nextcloud Login Flow v2 returned an invalid response.',
    });
  }
  const loginUrl = parsed?.login;
  const pollToken = parsed?.poll?.token;
  const pollEndpoint = parsed?.poll?.endpoint;
  if (!loginUrl || !pollToken || !pollEndpoint) {
    throw new GraphqlBadRequest({
      code: 'nextcloud_login_flow_failed',
      message: 'Nextcloud Login Flow v2 returned an incomplete response.',
    });
  }
  await policy.assertAllowedUrl(loginUrl);
  await policy.assertAllowedUrl(pollEndpoint);
  return { loginUrl, pollToken, pollEndpoint };
}

export async function pollNextcloudLoginFlow(
  policy: NextcloudRequestPolicy,
  pollEndpoint: string,
  pollToken: string
): Promise<NextcloudLoginFlowPollResult> {
  const body = new URLSearchParams({ token: pollToken }).toString();
  const response = await policy.fetch(pollEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  if (response.status === 404) {
    return { status: 'pending' };
  }
  const text = await response.text();
  if (!response.ok) {
    throw new GraphqlBadRequest({
      code: 'nextcloud_login_flow_failed',
      message: 'Nextcloud Login Flow v2 polling failed.',
    });
  }
  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new GraphqlBadRequest({
      code: 'nextcloud_login_flow_failed',
      message: 'Nextcloud Login Flow v2 returned an invalid poll response.',
    });
  }
  if (!parsed?.server || !parsed?.loginName || !parsed?.appPassword) {
    throw new GraphqlBadRequest({
      code: 'nextcloud_login_flow_failed',
      message: 'Nextcloud Login Flow v2 returned incomplete credentials.',
    });
  }
  return {
    status: 'complete',
    serverUrl: normalizeServerUrl(String(parsed.server)),
    username: String(parsed.loginName),
    appPassword: String(parsed.appPassword),
  };
}
