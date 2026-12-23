import { Injectable } from '@nestjs/common';
import type { NextcloudAccount, Prisma } from '@prisma/client';

import { CryptoHelper } from '../base';
import { BaseModel } from './base';

export interface UpsertNextcloudAccountInput {
  userId: string;
  serverUrl: string;
  username: string;
  appPassword: string;
  rootFolder?: string | null;
}

@Injectable()
export class NextcloudAccountModel extends BaseModel {
  constructor(private readonly crypto: CryptoHelper) {
    super();
  }

  private encryptPassword(password: string) {
    return this.crypto.encrypt(password);
  }

  private decryptPassword(password: string) {
    return this.crypto.decrypt(password);
  }

  async listByUser(userId: string) {
    return await this.db.nextcloudAccount.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(id: string) {
    return await this.db.nextcloudAccount.findUnique({
      where: { id },
    });
  }

  async getByUserServerUsername(
    userId: string,
    serverUrl: string,
    username: string
  ) {
    return await this.db.nextcloudAccount.findFirst({
      where: { userId, serverUrl, username },
    });
  }

  async upsert(input: UpsertNextcloudAccountInput) {
    const encryptedAppPassword = this.encryptPassword(input.appPassword);
    const data: Prisma.NextcloudAccountUncheckedCreateInput = {
      userId: input.userId,
      serverUrl: input.serverUrl,
      username: input.username,
      encryptedAppPassword,
      rootFolder: input.rootFolder ?? '/AFFiNE',
    };

    return await this.db.nextcloudAccount.upsert({
      where: {
        userId_serverUrl_username: {
          userId: input.userId,
          serverUrl: input.serverUrl,
          username: input.username,
        },
      },
      create: data,
      update: {
        encryptedAppPassword,
        rootFolder: data.rootFolder,
      },
    });
  }

  async updateRootFolder(id: string, rootFolder: string) {
    return await this.db.nextcloudAccount.update({
      where: { id },
      data: { rootFolder },
    });
  }

  async delete(id: string) {
    return await this.db.nextcloudAccount.delete({
      where: { id },
    });
  }

  decryptAccount(account: NextcloudAccount) {
    return {
      ...account,
      appPassword: this.decryptPassword(account.encryptedAppPassword),
    };
  }
}
