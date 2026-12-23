import { Injectable } from '@nestjs/common';
import type { NextcloudAccount } from '@prisma/client';

import { AuthenticationRequired, Config, GraphqlBadRequest } from '../../base';
import { Models } from '../../models';
import {
  NextcloudClient,
  normalizeRootFolder,
  normalizeServerUrl,
  pollNextcloudLoginFlow,
  startNextcloudLoginFlow,
} from './client';
import { NextcloudRequestPolicy } from './ssrf';
import type {
  LinkNextcloudAccountInput,
  NextcloudBrowseResult,
  NextcloudFileRef,
  PollNextcloudLoginFlowInput,
} from './types';

@Injectable()
export class NextcloudService {
  constructor(
    private readonly models: Models,
    private readonly config: Config
  ) {}

  private get pluginConfig() {
    return this.config.nextcloud;
  }

  private policy() {
    return new NextcloudRequestPolicy(this.pluginConfig);
  }

  private assertEnabled() {
    if (!this.pluginConfig?.enabled) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_disabled',
        message: 'Nextcloud integration is not enabled.',
      });
    }
  }

  toPublicAccount(account: NextcloudAccount) {
    return {
      id: account.id,
      serverUrl: account.serverUrl,
      username: account.username,
      rootFolder: account.rootFolder,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  async listAccounts(userId: string) {
    const accounts = await this.models.nextcloudAccount.listByUser(userId);
    return accounts.map(account => this.toPublicAccount(account));
  }

  async requireOwnedAccount(userId: string, accountId: string) {
    const account = await this.models.nextcloudAccount.get(accountId);
    if (!account || account.userId !== userId) {
      throw new GraphqlBadRequest({
        code: 'nextcloud_account_not_found',
        message: 'Nextcloud account was not found.',
      });
    }
    return account;
  }

  clientFor(account: NextcloudAccount) {
    const decrypted = this.models.nextcloudAccount.decryptAccount(account);
    return new NextcloudClient(this.policy(), {
      serverUrl: decrypted.serverUrl,
      username: decrypted.username,
      appPassword: decrypted.appPassword,
    });
  }

  async linkAccount(userId: string, input: LinkNextcloudAccountInput) {
    this.assertEnabled();
    const serverUrl = normalizeServerUrl(input.serverUrl);
    await this.policy().assertAllowedUrl(serverUrl);
    const rootFolder = normalizeRootFolder(input.rootFolder);
    const client = new NextcloudClient(this.policy(), {
      serverUrl,
      username: input.username,
      appPassword: input.appPassword,
    });
    await client.verifyCredentials();
    await client.ensureFolder(rootFolder);
    const account = await this.models.nextcloudAccount.upsert({
      userId,
      serverUrl,
      username: input.username,
      appPassword: input.appPassword,
      rootFolder,
    });
    return this.toPublicAccount(account);
  }

  async startLoginFlow(userId: string | null | undefined, serverUrl: string) {
    if (!userId) {
      throw new AuthenticationRequired();
    }
    this.assertEnabled();
    const normalized = normalizeServerUrl(serverUrl);
    await this.policy().assertAllowedUrl(normalized);
    return await startNextcloudLoginFlow(this.policy(), normalized);
  }

  async pollLoginFlow(userId: string, input: PollNextcloudLoginFlowInput) {
    this.assertEnabled();
    await this.policy().assertAllowedUrl(input.pollEndpoint);
    const result = await pollNextcloudLoginFlow(
      this.policy(),
      input.pollEndpoint,
      input.pollToken
    );
    if (result.status === 'pending') {
      return null;
    }
    return await this.linkAccount(userId, {
      serverUrl: result.serverUrl || input.serverUrl,
      username: result.username,
      appPassword: result.appPassword,
      rootFolder: input.rootFolder,
    });
  }

  async updateRootFolder(
    userId: string,
    accountId: string,
    rootFolder: string
  ) {
    const account = await this.requireOwnedAccount(userId, accountId);
    const normalized = normalizeRootFolder(rootFolder);
    const client = this.clientFor(account);
    await client.ensureFolder(normalized);
    const updated = await this.models.nextcloudAccount.updateRootFolder(
      accountId,
      normalized
    );
    return this.toPublicAccount(updated);
  }

  async unlinkAccount(userId: string, accountId: string) {
    const account = await this.models.nextcloudAccount.get(accountId);
    if (!account || account.userId !== userId) {
      return false;
    }
    await this.models.nextcloudAccount.delete(accountId);
    return true;
  }

  async upload(params: {
    userId: string;
    accountId: string;
    filename: string;
    mime?: string | null;
    path?: string | null;
    body: Buffer;
  }): Promise<NextcloudFileRef> {
    const account = await this.requireOwnedAccount(
      params.userId,
      params.accountId
    );
    return await this.clientFor(account).uploadFile({
      accountId: account.id,
      rootFolder: account.rootFolder,
      relativePath: params.path,
      filename: params.filename,
      mime: params.mime,
      body: params.body,
    });
  }

  async browse(params: {
    userId: string;
    accountId: string;
    path?: string | null;
    query?: string | null;
  }): Promise<NextcloudBrowseResult> {
    const account = await this.requireOwnedAccount(
      params.userId,
      params.accountId
    );
    const client = this.clientFor(account);
    if (params.query) {
      return await client.search({
        accountId: account.id,
        rootFolder: account.rootFolder,
        query: params.query,
      });
    }
    return await client.browse({
      accountId: account.id,
      rootFolder: account.rootFolder,
      path: params.path,
    });
  }

  async getMeta(userId: string, accountId: string, fileId: string) {
    const account = await this.requireOwnedAccount(userId, accountId);
    return await this.clientFor(account).resolveByFileId({
      accountId: account.id,
      fileId,
    });
  }

  async download(userId: string, accountId: string, fileId: string) {
    const account = await this.requireOwnedAccount(userId, accountId);
    const client = this.clientFor(account);
    const meta = await client.resolveByFileId({
      accountId: account.id,
      fileId,
    });
    const downloaded = await client.download(fileId);
    return { ...downloaded, meta };
  }

  async preview(userId: string, accountId: string, fileId: string) {
    const account = await this.requireOwnedAccount(userId, accountId);
    return await this.clientFor(account).preview(fileId);
  }
}
