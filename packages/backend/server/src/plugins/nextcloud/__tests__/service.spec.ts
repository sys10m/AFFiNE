import ava from 'ava';

import { createModule } from '../../../__tests__/create-module';
import { Mockers } from '../../../__tests__/mocks';
import { CryptoHelper, GraphqlBadRequest } from '../../../base';
import { ConfigModule } from '../../../base/config';
import { ServerConfigModule } from '../../../core/config';
import { Models } from '../../../models';
import { NextcloudModule } from '../index';
import { NextcloudService } from '../service';
import { createMockNextcloud } from './mock-nextcloud';

const test = ava.serial;

const createNextcloudModule = async (config: Record<string, unknown>) => {
  const module = await createModule({
    imports: [
      ServerConfigModule,
      NextcloudModule,
      ConfigModule.override({
        nextcloud: config,
      }),
    ],
  });
  module.get(CryptoHelper).onConfigInit();
  return module;
};

test('encrypts and decrypts stored Nextcloud app passwords', async t => {
  const module = await createNextcloudModule({
    enabled: true,
    allowInsecureHttp: true,
    blockPrivateNetwork: false,
  });
  t.teardown(() => module.close());

  const models = module.get(Models);
  const user = await module.create(Mockers.User);
  const account = await models.nextcloudAccount.upsert({
    userId: user.id,
    serverUrl: 'https://cloud.example.com',
    username: 'alice',
    appPassword: 'super-secret-app-password',
    rootFolder: '/AFFiNE',
  });

  t.not(account.encryptedAppPassword, 'super-secret-app-password');
  t.is(
    models.nextcloudAccount.decryptAccount(account).appPassword,
    'super-secret-app-password'
  );
});

test('linkNextcloudAccount blocks private network hosts', async t => {
  const module = await createNextcloudModule({
    enabled: true,
    allowInsecureHttp: true,
    blockPrivateNetwork: true,
  });
  t.teardown(() => module.close());

  const service = module.get(NextcloudService);
  const user = await module.create(Mockers.User);
  const error = await t.throwsAsync(() =>
    service.linkAccount(user.id, {
      serverUrl: 'http://127.0.0.1:1',
      username: 'alice',
      appPassword: 'secret',
    })
  );
  t.true(error instanceof GraphqlBadRequest);
  t.is((error as GraphqlBadRequest).data?.code, 'nextcloud_private_network');
});

test('linkNextcloudAccount enforces allowed hosts', async t => {
  const module = await createNextcloudModule({
    enabled: true,
    allowedHosts: ['allowed.example.com'],
  });
  t.teardown(() => module.close());

  const service = module.get(NextcloudService);
  const user = await module.create(Mockers.User);
  const error = await t.throwsAsync(() =>
    service.linkAccount(user.id, {
      serverUrl: 'https://blocked.example.com',
      username: 'alice',
      appPassword: 'secret',
    })
  );
  t.true(error instanceof GraphqlBadRequest);
  t.is((error as GraphqlBadRequest).data?.code, 'nextcloud_host_blocked');
});

test('links via app password, uploads, browses, searches, and resolves files', async t => {
  const nextcloud = await createMockNextcloud();
  t.teardown(() => nextcloud.server.close());

  const module = await createNextcloudModule({
    enabled: true,
    allowInsecureHttp: true,
    blockPrivateNetwork: false,
  });
  t.teardown(() => module.close());

  const service = module.get(NextcloudService);
  const models = module.get(Models);
  const user = await module.create(Mockers.User);

  const account = await service.linkAccount(user.id, {
    serverUrl: nextcloud.baseUrl,
    username: nextcloud.username,
    appPassword: nextcloud.password,
    rootFolder: '/AFFiNE',
  });

  t.is(account.username, nextcloud.username);
  t.falsy((account as { encryptedAppPassword?: string }).encryptedAppPassword);
  t.falsy((account as { appPassword?: string }).appPassword);

  const stored = await models.nextcloudAccount.get(account.id);
  t.truthy(stored);
  t.not(stored?.encryptedAppPassword, nextcloud.password);

  const uploaded = await service.upload({
    userId: user.id,
    accountId: account.id,
    filename: 'hello.txt',
    mime: 'text/plain',
    path: 'docs',
    body: Buffer.from('hello nextcloud'),
  });
  t.is(uploaded.name, 'hello.txt');
  t.truthy(uploaded.fileId);
  t.is(uploaded.path, '/AFFiNE/docs/hello.txt');
  t.is(uploaded.webUrl, `${nextcloud.baseUrl}/f/${uploaded.fileId}`);
  t.true(nextcloud.requests.some(request => request.method === 'MKCOL'));
  t.true(nextcloud.requests.some(request => request.method === 'PUT'));

  const listing = await service.browse({
    userId: user.id,
    accountId: account.id,
    path: 'docs',
  });
  t.is(listing.files.length, 1);
  t.is(listing.files[0]?.fileId, uploaded.fileId);

  const search = await service.browse({
    userId: user.id,
    accountId: account.id,
    query: 'hello',
  });
  t.true(search.files.some(file => file.fileId === uploaded.fileId));

  const meta = await service.getMeta(user.id, account.id, uploaded.fileId);
  t.is(meta.path, uploaded.path);

  const downloaded = await service.download(
    user.id,
    account.id,
    uploaded.fileId
  );
  t.is(await downloaded.response.text(), 'hello nextcloud');

  const preview = await service.preview(user.id, account.id, uploaded.fileId);
  t.is(await preview.text(), `preview:${uploaded.fileId}`);
});

test('supports Nextcloud Login Flow v2 start and poll', async t => {
  const nextcloud = await createMockNextcloud({ loginFlowPendingPolls: 1 });
  t.teardown(() => nextcloud.server.close());

  const module = await createNextcloudModule({
    enabled: true,
    allowInsecureHttp: true,
    blockPrivateNetwork: false,
  });
  t.teardown(() => module.close());

  const service = module.get(NextcloudService);
  const user = await module.create(Mockers.User);
  const flow = await service.startLoginFlow(user.id, nextcloud.baseUrl);
  t.truthy(flow.loginUrl);
  t.truthy(flow.pollToken);
  t.truthy(flow.pollEndpoint);

  const pending = await service.pollLoginFlow(user.id, {
    serverUrl: nextcloud.baseUrl,
    pollToken: flow.pollToken,
    pollEndpoint: flow.pollEndpoint,
  });
  t.is(pending, null);

  const account = await service.pollLoginFlow(user.id, {
    serverUrl: nextcloud.baseUrl,
    pollToken: flow.pollToken,
    pollEndpoint: flow.pollEndpoint,
    rootFolder: '/AFFiNE',
  });
  t.truthy(account);
  t.is(account?.username, nextcloud.username);
});

test('rejects invalid app passwords before saving', async t => {
  const nextcloud = await createMockNextcloud();
  t.teardown(() => nextcloud.server.close());

  const module = await createNextcloudModule({
    enabled: true,
    allowInsecureHttp: true,
    blockPrivateNetwork: false,
  });
  t.teardown(() => module.close());

  const service = module.get(NextcloudService);
  const models = module.get(Models);
  const user = await module.create(Mockers.User);
  const error = await t.throwsAsync(() =>
    service.linkAccount(user.id, {
      serverUrl: nextcloud.baseUrl,
      username: nextcloud.username,
      appPassword: 'wrong-password',
    })
  );
  t.true(error instanceof GraphqlBadRequest);
  t.is(
    (error as GraphqlBadRequest).data?.code,
    'nextcloud_invalid_credentials'
  );
  t.is((await models.nextcloudAccount.listByUser(user.id)).length, 0);
});

test('update root folder and unlink stay scoped to the owner', async t => {
  const nextcloud = await createMockNextcloud();
  t.teardown(() => nextcloud.server.close());

  const module = await createNextcloudModule({
    enabled: true,
    allowInsecureHttp: true,
    blockPrivateNetwork: false,
  });
  t.teardown(() => module.close());

  const service = module.get(NextcloudService);
  const owner = await module.create(Mockers.User);
  const other = await module.create(Mockers.User);
  const account = await service.linkAccount(owner.id, {
    serverUrl: nextcloud.baseUrl,
    username: nextcloud.username,
    appPassword: nextcloud.password,
  });

  const updated = await service.updateRootFolder(
    owner.id,
    account.id,
    '/Documents'
  );
  t.is(updated.rootFolder, '/Documents');

  const stolen = await t.throwsAsync(() =>
    service.browse({
      userId: other.id,
      accountId: account.id,
    })
  );
  t.true(stolen instanceof GraphqlBadRequest);

  t.false(await service.unlinkAccount(other.id, account.id));
  t.true(await service.unlinkAccount(owner.id, account.id));
});
