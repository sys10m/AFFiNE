import { Button, Input, notify } from '@affine/component';
import { NextcloudService } from '@affine/core/modules/integration';
import { useI18n } from '@affine/i18n';
import { useLiveData, useService } from '@toeverything/infra';
import { useCallback, useEffect, useState } from 'react';

import { IntegrationSettingHeader } from '../setting';
import * as styles from './setting-panel.css';

export const NextcloudSettingPanel = () => {
  const t = useI18n();
  const nextcloud = useService(NextcloudService);
  const accounts = useLiveData(nextcloud.accounts$);
  const loading = useLiveData(nextcloud.loading$);
  const [serverUrl, setServerUrl] = useState('');
  const [username, setUsername] = useState('');
  const [appPassword, setAppPassword] = useState('');
  const [rootFolder, setRootFolder] = useState('/AFFiNE');
  const [busy, setBusy] = useState(false);
  const [loginHint, setLoginHint] = useState<string | null>(null);

  useEffect(() => {
    nextcloud.listAccounts().catch(() => undefined);
  }, [nextcloud]);

  const handleManualConnect = useCallback(async () => {
    setBusy(true);
    try {
      await nextcloud.linkAccount({
        serverUrl,
        username,
        appPassword,
        rootFolder,
      });
      setAppPassword('');
      notify.success({
        title: t['com.affine.integration.nextcloud.connect-success'](),
      });
    } catch (error) {
      console.error('Failed to connect Nextcloud', error);
      notify.error({
        title: t['com.affine.integration.nextcloud.connect-error'](),
      });
    } finally {
      setBusy(false);
    }
  }, [appPassword, nextcloud, rootFolder, serverUrl, t, username]);

  const handleLoginFlow = useCallback(async () => {
    setBusy(true);
    setLoginHint(null);
    try {
      const flow = await nextcloud.startLoginFlow(serverUrl);
      window.open(flow.loginUrl, '_blank', 'noopener,noreferrer');
      setLoginHint(t['com.affine.integration.nextcloud.login-flow-wait']());
      const started = Date.now();
      while (Date.now() - started < 5 * 60 * 1000) {
        const account = await nextcloud.pollLoginFlow({
          serverUrl,
          pollToken: flow.pollToken,
          pollEndpoint: flow.pollEndpoint,
          rootFolder,
        });
        if (account) {
          setLoginHint(null);
          notify.success({
            title: t['com.affine.integration.nextcloud.connect-success'](),
          });
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      throw new Error('Login Flow timed out');
    } catch (error) {
      console.error('Failed to complete Nextcloud Login Flow', error);
      notify.error({
        title: t['com.affine.integration.nextcloud.connect-error'](),
      });
    } finally {
      setBusy(false);
    }
  }, [nextcloud, rootFolder, serverUrl, t]);

  const handleDisconnect = useCallback(
    async (accountId: string) => {
      setBusy(true);
      try {
        await nextcloud.unlinkAccount(accountId);
      } catch (error) {
        console.error('Failed to disconnect Nextcloud', error);
        notify.error({
          title: t['com.affine.integration.nextcloud.disconnect-error'](),
        });
      } finally {
        setBusy(false);
      }
    },
    [nextcloud, t]
  );

  const handleSaveFolder = useCallback(
    async (accountId: string, folder: string) => {
      setBusy(true);
      try {
        await nextcloud.updateRootFolder(accountId, folder);
      } catch (error) {
        console.error('Failed to update Nextcloud folder', error);
        notify.error({
          title: t['com.affine.integration.nextcloud.folder-error'](),
        });
      } finally {
        setBusy(false);
      }
    },
    [nextcloud, t]
  );

  return (
    <>
      <IntegrationSettingHeader
        icon={null}
        name={t['com.affine.integration.nextcloud.name']()}
        desc={t['com.affine.integration.nextcloud.desc']()}
        divider={false}
      />
      <div className={styles.panel}>
        {loading && accounts.length === 0 ? (
          <div className={styles.empty}>
            {t['com.affine.integration.nextcloud.loading']()}
          </div>
        ) : null}
        {accounts.map(account => (
          <NextcloudAccountCard
            key={account.id}
            accountId={account.id}
            title={`${account.username} · ${account.serverUrl}`}
            rootFolder={account.rootFolder}
            busy={busy}
            onSaveFolder={handleSaveFolder}
            onDisconnect={handleDisconnect}
          />
        ))}
        {accounts.length === 0 && !loading ? (
          <div className={styles.empty}>
            {t['com.affine.integration.nextcloud.empty']()}
          </div>
        ) : null}

        <section className={styles.card}>
          <div className={styles.title}>
            {t['com.affine.integration.nextcloud.connect-title']()}
          </div>
          <div className={styles.form}>
            <Input
              value={serverUrl}
              onChange={setServerUrl}
              placeholder={t[
                'com.affine.integration.nextcloud.server-placeholder'
              ]()}
            />
            <Input
              value={rootFolder}
              onChange={setRootFolder}
              placeholder="/AFFiNE"
            />
            <div className={styles.actions}>
              <Button
                variant="primary"
                disabled={!serverUrl || busy}
                loading={busy}
                onClick={() => void handleLoginFlow()}
              >
                {t['com.affine.integration.nextcloud.login-flow']()}
              </Button>
            </div>
            {loginHint ? (
              <div className={styles.caption}>{loginHint}</div>
            ) : null}
            <Input
              value={username}
              onChange={setUsername}
              placeholder={t[
                'com.affine.integration.nextcloud.username-placeholder'
              ]()}
            />
            <Input
              value={appPassword}
              onChange={setAppPassword}
              type="password"
              placeholder={t[
                'com.affine.integration.nextcloud.password-placeholder'
              ]()}
            />
            <div className={styles.actions}>
              <Button
                disabled={!serverUrl || !username || !appPassword || busy}
                loading={busy}
                onClick={() => void handleManualConnect()}
              >
                {t['com.affine.integration.nextcloud.app-password']()}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

const NextcloudAccountCard = ({
  accountId,
  title,
  rootFolder,
  busy,
  onSaveFolder,
  onDisconnect,
}: {
  accountId: string;
  title: string;
  rootFolder: string;
  busy: boolean;
  onSaveFolder: (accountId: string, folder: string) => Promise<void>;
  onDisconnect: (accountId: string) => Promise<void>;
}) => {
  const t = useI18n();
  const [folder, setFolder] = useState(rootFolder);

  useEffect(() => {
    setFolder(rootFolder);
  }, [rootFolder]);

  return (
    <section className={styles.card}>
      <div className={styles.row}>
        <div>
          <div className={styles.title}>{title}</div>
          <div className={styles.caption}>
            {t['com.affine.integration.nextcloud.folder-label']()}
          </div>
        </div>
        <Button disabled={busy} onClick={() => void onDisconnect(accountId)}>
          {t['com.affine.integration.nextcloud.disconnect']()}
        </Button>
      </div>
      <div className={styles.row}>
        <Input value={folder} onChange={setFolder} />
        <Button
          disabled={busy || folder === rootFolder}
          onClick={() => void onSaveFolder(accountId, folder)}
        >
          {t['com.affine.editCollection.save']()}
        </Button>
      </div>
    </section>
  );
};
