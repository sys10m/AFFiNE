import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class NextcloudAccountObjectType {
  @Field()
  id!: string;

  @Field()
  serverUrl!: string;

  @Field()
  username!: string;

  @Field()
  rootFolder!: string;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

@ObjectType()
export class NextcloudLoginFlowObjectType {
  @Field()
  loginUrl!: string;

  @Field()
  pollToken!: string;

  @Field()
  pollEndpoint!: string;
}

@ObjectType()
export class NextcloudFileRefObjectType {
  @Field()
  accountId!: string;

  @Field()
  fileId!: string;

  @Field()
  path!: string;

  @Field()
  name!: string;

  @Field(() => String, { nullable: true })
  mime?: string | null;

  @Field(() => Int, { nullable: true })
  size?: number | null;

  @Field(() => String, { nullable: true })
  etag?: string | null;

  @Field()
  webUrl!: string;
}

@InputType()
export class LinkNextcloudAccountInput {
  @Field()
  serverUrl!: string;

  @Field()
  username!: string;

  @Field()
  appPassword!: string;

  @Field(() => String, { nullable: true })
  rootFolder?: string | null;
}

@InputType()
export class StartNextcloudLoginFlowInput {
  @Field()
  serverUrl!: string;
}

@InputType()
export class PollNextcloudLoginFlowInput {
  @Field()
  serverUrl!: string;

  @Field()
  pollToken!: string;

  @Field()
  pollEndpoint!: string;

  @Field(() => String, { nullable: true })
  rootFolder?: string | null;
}

export type NextcloudFileRef = {
  accountId: string;
  fileId: string;
  path: string;
  name: string;
  mime: string | null;
  size: number | null;
  etag: string | null;
  webUrl: string;
};

export type NextcloudFolderEntry = {
  path: string;
  name: string;
  isFolder: true;
};

export type NextcloudBrowseResult = {
  path: string;
  folders: NextcloudFolderEntry[];
  files: NextcloudFileRef[];
};
