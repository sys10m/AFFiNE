import {
  Args,
  Mutation,
  Parent,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';

import { ActionForbidden, AuthenticationRequired, Config } from '../../base';
import { CurrentUser } from '../../core/auth';
import { ServerConfigType } from '../../core/config/types';
import { UserType } from '../../core/user';
import { NextcloudService } from './service';
import {
  LinkNextcloudAccountInput,
  NextcloudAccountObjectType,
  NextcloudLoginFlowObjectType,
  PollNextcloudLoginFlowInput,
  StartNextcloudLoginFlowInput,
} from './types';

@Resolver(() => ServerConfigType)
export class NextcloudServerConfigResolver {
  constructor(private readonly config: Config) {}

  @ResolveField(() => Boolean)
  nextcloudEnabled() {
    return !!this.config.nextcloud?.enabled;
  }
}

@Resolver(() => UserType)
export class UserNextcloudResolver {
  constructor(private readonly nextcloud: NextcloudService) {}

  @ResolveField(() => [NextcloudAccountObjectType])
  async nextcloudAccounts(
    @CurrentUser() currentUser: CurrentUser,
    @Parent() user: UserType
  ) {
    if (!currentUser || currentUser.id !== user.id) {
      throw new ActionForbidden();
    }
    return await this.nextcloud.listAccounts(user.id);
  }
}

@Resolver(() => NextcloudAccountObjectType)
export class NextcloudMutationResolver {
  constructor(private readonly nextcloud: NextcloudService) {}

  @Mutation(() => NextcloudAccountObjectType)
  async linkNextcloudAccount(
    @CurrentUser() user: CurrentUser | null,
    @Args('input') input: LinkNextcloudAccountInput
  ) {
    if (!user) {
      throw new AuthenticationRequired();
    }
    return await this.nextcloud.linkAccount(user.id, input);
  }

  @Mutation(() => NextcloudLoginFlowObjectType)
  async startNextcloudLoginFlow(
    @CurrentUser() user: CurrentUser | null,
    @Args('input') input: StartNextcloudLoginFlowInput
  ) {
    if (!user) {
      throw new AuthenticationRequired();
    }
    return await this.nextcloud.startLoginFlow(user.id, input.serverUrl);
  }

  @Mutation(() => NextcloudAccountObjectType, { nullable: true })
  async pollNextcloudLoginFlow(
    @CurrentUser() user: CurrentUser | null,
    @Args('input') input: PollNextcloudLoginFlowInput
  ) {
    if (!user) {
      throw new AuthenticationRequired();
    }
    return await this.nextcloud.pollLoginFlow(user.id, input);
  }

  @Mutation(() => NextcloudAccountObjectType, { nullable: true })
  async updateNextcloudAccount(
    @CurrentUser() user: CurrentUser,
    @Args('accountId') accountId: string,
    @Args('rootFolder') rootFolder: string
  ) {
    return await this.nextcloud.updateRootFolder(
      user.id,
      accountId,
      rootFolder
    );
  }

  @Mutation(() => Boolean)
  async unlinkNextcloudAccount(
    @CurrentUser() user: CurrentUser,
    @Args('accountId') accountId: string
  ) {
    return await this.nextcloud.unlinkAccount(user.id, accountId);
  }
}
