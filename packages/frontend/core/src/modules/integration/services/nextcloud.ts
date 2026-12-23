import {
  linkNextcloudAccountMutation,
  nextcloudAccountsQuery,
  pollNextcloudLoginFlowMutation,
  startNextcloudLoginFlowMutation,
  unlinkNextcloudAccountMutation,
  updateNextcloudAccountMutation,
} from '@affine/graphql';
import { LiveData, Service } from '@toeverything/infra';

import type { WorkspaceServerService } from '../../cloud';
import type {
  LinkNextcloudAccountInput,
  NextcloudAccount,
  NextcloudBrowseResult,
  NextcloudFileRef,
  NextcloudLoginFlow,
} from '../types/nextcloud';
import {
  NextcloudMetaRefreshCache,
  type NextcloudMetaRefreshOptions,
  type NextcloudMetaRefreshResult,
} from '../utils/nextcloud-meta-refresh';
import {
  nextcloudContentPath,
  nextcloudFilesPath,
  nextcloudMetaPath,
  nextcloudPreviewPath,
  nextcloudUploadPath,
  toAbsoluteServerUrl,
} from '../utils/nextcloud-urls';

export class NextcloudService extends Service {
  readonly accounts$ = new LiveData<NextcloudAccount[]>([]);
  readonly loading$ = new LiveData(false);
  private readonly metaCache = new NextcloudMetaRefreshCache(
    (accountId, fileId) => this.getMeta(accountId, fileId)
  );

  constructor(private readonly workspaceServerService: WorkspaceServerService) {
    super();
  }

  private get server() {
    return this.workspaceServerService.server;
  }

  async listAccounts(signal?: AbortSignal) {
    const server = this.server;
    if (!server) {
      this.accounts$.setValue([]);
      return [];
    }
    this.loading$.setValue(true);
    try {
      const data = await server.gql({
        query: nextcloudAccountsQuery,
        context: { signal },
      });
      const accounts = data.currentUser?.nextcloudAccounts ?? [];
      this.accounts$.setValue(accounts);
      return accounts;
    } finally {
      this.loading$.setValue(false);
    }
  }

  async linkAccount(input: LinkNextcloudAccountInput) {
    const server = this.server;
    if (!server) {
      throw new Error('No server available');
    }
    const data = await server.gql({
      query: linkNextcloudAccountMutation,
      variables: { input },
    });
    await this.listAccounts();
    return data.linkNextcloudAccount;
  }

  async startLoginFlow(serverUrl: string): Promise<NextcloudLoginFlow> {
    const server = this.server;
    if (!server) {
      throw new Error('No server available');
    }
    const data = await server.gql({
      query: startNextcloudLoginFlowMutation,
      variables: { input: { serverUrl } },
    });
    return data.startNextcloudLoginFlow;
  }

  async pollLoginFlow(input: {
    serverUrl: string;
    pollToken: string;
    pollEndpoint: string;
    rootFolder?: string | null;
  }) {
    const server = this.server;
    if (!server) {
      throw new Error('No server available');
    }
    const data = await server.gql({
      query: pollNextcloudLoginFlowMutation,
      variables: { input },
    });
    if (data.pollNextcloudLoginFlow) {
      await this.listAccounts();
    }
    return data.pollNextcloudLoginFlow;
  }

  async updateRootFolder(accountId: string, rootFolder: string) {
    const server = this.server;
    if (!server) {
      throw new Error('No server available');
    }
    const data = await server.gql({
      query: updateNextcloudAccountMutation,
      variables: { accountId, rootFolder },
    });
    await this.listAccounts();
    return data.updateNextcloudAccount;
  }

  async unlinkAccount(accountId: string) {
    const server = this.server;
    if (!server) {
      throw new Error('No server available');
    }
    const data = await server.gql({
      query: unlinkNextcloudAccountMutation,
      variables: { accountId },
    });
    await this.listAccounts();
    return data.unlinkNextcloudAccount;
  }

  async upload(
    accountId: string,
    file: Blob,
    options: { filename: string; path?: string; mime?: string }
  ): Promise<NextcloudFileRef> {
    const response = await this.fetch(
      nextcloudUploadPath(accountId, options.filename, options.path),
      {
        method: 'POST',
        headers: {
          'Content-Type':
            options.mime || file.type || 'application/octet-stream',
        },
        body: file,
        timeout: 0,
      }
    );
    return (await response.json()) as NextcloudFileRef;
  }

  async browse(
    accountId: string,
    path?: string
  ): Promise<NextcloudBrowseResult> {
    const response = await this.fetch(nextcloudFilesPath(accountId, { path }));
    return (await response.json()) as NextcloudBrowseResult;
  }

  async search(
    accountId: string,
    query: string
  ): Promise<NextcloudBrowseResult> {
    const response = await this.fetch(
      nextcloudFilesPath(accountId, { q: query })
    );
    return (await response.json()) as NextcloudBrowseResult;
  }

  async getMeta(accountId: string, fileId: string): Promise<NextcloudFileRef> {
    const response = await this.fetch(nextcloudMetaPath(accountId, fileId));
    return (await response.json()) as NextcloudFileRef;
  }

  async refreshFileMeta(
    file: NextcloudFileRef,
    options?: NextcloudMetaRefreshOptions
  ): Promise<NextcloudMetaRefreshResult> {
    return await this.metaCache.refresh(file, options);
  }

  async refreshFileMetas(
    files: NextcloudFileRef[],
    options?: NextcloudMetaRefreshOptions
  ): Promise<NextcloudMetaRefreshResult[]> {
    return await this.metaCache.refreshMany(files, options);
  }

  invalidateFileMeta(accountId: string, fileId: string) {
    this.metaCache.invalidate(accountId, fileId);
  }

  contentUrl(accountId: string, fileId: string) {
    return this.absoluteUrl(nextcloudContentPath(accountId, fileId));
  }

  previewUrl(accountId: string, fileId: string) {
    return this.absoluteUrl(nextcloudPreviewPath(accountId, fileId));
  }

  async fetchContent(accountId: string, fileId: string): Promise<Blob> {
    const response = await this.fetch(nextcloudContentPath(accountId, fileId), {
      timeout: 0,
    });
    return await response.blob();
  }

  async fetchPreview(accountId: string, fileId: string): Promise<Blob> {
    const response = await this.fetch(nextcloudPreviewPath(accountId, fileId), {
      timeout: 0,
    });
    return await response.blob();
  }

  openUrl(file: Pick<NextcloudFileRef, 'webUrl'>) {
    return file.webUrl;
  }

  private async fetch(path: string, init?: RequestInit & { timeout?: number }) {
    const server = this.server;
    if (!server) {
      throw new Error('No server available');
    }
    return await server.fetch(path, init);
  }

  private absoluteUrl(path: string) {
    const server = this.server;
    if (!server) {
      return path;
    }
    return toAbsoluteServerUrl(server.baseUrl, path);
  }
}
