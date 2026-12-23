import ava from 'ava';

import { createApp } from '../../../__tests__/e2e/create-app';
import { ConfigModule } from '../../../base/config';
import { createMockNextcloud } from './mock-nextcloud';

const test = ava.serial;

const gql = async (
  app: Awaited<ReturnType<typeof createApp>>,
  query: string,
  variables?: Record<string, unknown>
) => {
  const res = await app
    .POST('/graphql')
    .set('content-type', 'application/json')
    .send({ query, variables })
    .expect(200);
  if (res.body.errors) {
    throw new Error(JSON.stringify(res.body.errors));
  }
  return res.body.data;
};

test('authenticated Nextcloud proxy uploads, lists, streams, and previews files', async t => {
  const nextcloud = await createMockNextcloud();
  t.teardown(() => nextcloud.server.close());

  await using app = await createApp({
    imports: [
      ConfigModule.override({
        nextcloud: {
          enabled: true,
          allowInsecureHttp: true,
          blockPrivateNetwork: false,
        },
      }),
    ],
  });

  await app.GET('/api/nextcloud/accounts/missing/files').expect(401);

  const user = await app.signup();
  const linked = await gql(
    app,
    `mutation linkNextcloudAccount($input: LinkNextcloudAccountInput!) {
      linkNextcloudAccount(input: $input) {
        id
        username
        serverUrl
        rootFolder
      }
    }`,
    {
      input: {
        serverUrl: nextcloud.baseUrl,
        username: nextcloud.username,
        appPassword: nextcloud.password,
        rootFolder: '/AFFiNE',
      },
    }
  );
  t.is(linked.linkNextcloudAccount.username, nextcloud.username);

  const accounts = await gql(
    app,
    `query {
      currentUser {
        nextcloudAccounts {
          id
          username
        }
      }
    }`
  );
  t.is(accounts.currentUser.nextcloudAccounts.length, 1);

  const accountId = linked.linkNextcloudAccount.id;
  const upload = await app
    .POST(
      `/api/nextcloud/accounts/${accountId}/upload?filename=hello.txt&path=docs`
    )
    .set('Content-Type', 'text/plain')
    .send(Buffer.from('hello from controller'))
    .expect(201);

  t.is(upload.body.name, 'hello.txt');
  t.truthy(upload.body.fileId);

  const listing = await app
    .GET(`/api/nextcloud/accounts/${accountId}/files?path=docs`)
    .expect(200);
  t.is(listing.body.files.length, 1);

  const meta = await app
    .GET(
      `/api/nextcloud/accounts/${accountId}/files/${upload.body.fileId}/meta`
    )
    .expect(200);
  t.is(meta.body.path, '/AFFiNE/docs/hello.txt');

  const content = await app
    .GET(
      `/api/nextcloud/accounts/${accountId}/files/${upload.body.fileId}/content`
    )
    .expect(200);
  t.is(content.text, 'hello from controller');
  t.regex(String(content.headers['content-disposition']), /hello\.txt/);

  const preview = await app
    .GET(
      `/api/nextcloud/accounts/${accountId}/files/${upload.body.fileId}/preview`
    )
    .expect(200);
  t.is(
    Buffer.from(preview.body).toString('utf8'),
    `preview:${upload.body.fileId}`
  );

  const other = await app.createUser();
  await app.login(other);
  await app.GET(`/api/nextcloud/accounts/${accountId}/files`).expect(400);

  t.truthy(user.id);
});

test('resolves renamed and moved Nextcloud files by immutable oc:fileid', async t => {
  const nextcloud = await createMockNextcloud();
  t.teardown(() => nextcloud.server.close());

  await using app = await createApp({
    imports: [
      ConfigModule.override({
        nextcloud: {
          enabled: true,
          allowInsecureHttp: true,
          blockPrivateNetwork: false,
        },
      }),
    ],
  });

  await app.signup();
  const linked = await gql(
    app,
    `mutation linkNextcloudAccount($input: LinkNextcloudAccountInput!) {
      linkNextcloudAccount(input: $input) {
        id
      }
    }`,
    {
      input: {
        serverUrl: nextcloud.baseUrl,
        username: nextcloud.username,
        appPassword: nextcloud.password,
        rootFolder: '/AFFiNE',
      },
    }
  );
  const accountId = linked.linkNextcloudAccount.id;
  const upload = await app
    .POST(
      `/api/nextcloud/accounts/${accountId}/upload?filename=hello.txt&path=/AFFiNE/docs`
    )
    .set('Content-Type', 'text/plain')
    .send(Buffer.from('hello from controller'))
    .expect(201);

  const fileId = upload.body.fileId as string;
  t.truthy(fileId);
  t.is(upload.body.path, '/AFFiNE/docs/hello.txt');

  await nextcloud.move('/AFFiNE/docs/hello.txt', '/AFFiNE/archive/renamed.txt');

  const meta = await app
    .GET(`/api/nextcloud/accounts/${accountId}/files/${fileId}/meta`)
    .expect(200);
  t.is(meta.body.fileId, fileId);
  t.is(meta.body.name, 'renamed.txt');
  t.is(meta.body.path, '/AFFiNE/archive/renamed.txt');
  t.is(meta.body.webUrl, `${nextcloud.baseUrl}/f/${fileId}`);
});
