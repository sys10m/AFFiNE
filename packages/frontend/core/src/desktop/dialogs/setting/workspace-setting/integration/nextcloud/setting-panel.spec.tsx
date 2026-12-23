/**
 * @vitest-environment happy-dom
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const nextcloudState = vi.hoisted(() => ({
  accounts: [] as Array<{
    id: string;
    serverUrl: string;
    username: string;
    rootFolder: string;
  }>,
  listAccounts: vi.fn(async () => nextcloudState.accounts),
  linkAccount: vi.fn(async () => undefined),
  startLoginFlow: vi.fn(async () => ({
    loginUrl: 'https://cloud.example.com/login',
    pollToken: 'token',
    pollEndpoint: 'https://cloud.example.com/poll',
  })),
  pollLoginFlow: vi.fn(async () => null),
  unlinkAccount: vi.fn(async () => true),
  updateRootFolder: vi.fn(async () => undefined),
}));

vi.mock('@affine/component', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
  Input: ({
    value,
    onChange,
    placeholder,
  }: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  }) => (
    <input
      value={value}
      placeholder={placeholder}
      onChange={event => onChange(event.currentTarget.value)}
    />
  ),
  notify: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@affine/i18n', () => ({
  useI18n: () =>
    new Proxy(
      {},
      {
        get: (_target, key: string) => () => key,
      }
    ),
}));

vi.mock('@toeverything/infra', () => ({
  useLiveData: (value: unknown) => {
    if (value === nextcloudState.accounts) {
      return nextcloudState.accounts;
    }
    if (typeof value === 'boolean') {
      return value;
    }
    return nextcloudState.accounts;
  },
  useService: () => ({
    accounts$: nextcloudState.accounts,
    loading$: false,
    listAccounts: nextcloudState.listAccounts,
    linkAccount: nextcloudState.linkAccount,
    startLoginFlow: nextcloudState.startLoginFlow,
    pollLoginFlow: nextcloudState.pollLoginFlow,
    unlinkAccount: nextcloudState.unlinkAccount,
    updateRootFolder: nextcloudState.updateRootFolder,
  }),
}));

vi.mock('@affine/core/modules/integration', () => ({
  NextcloudService: class NextcloudService {},
}));

vi.mock('../setting', () => ({
  IntegrationSettingHeader: ({ name }: { name: string }) => <h1>{name}</h1>,
}));

import { NextcloudSettingPanel } from './setting-panel';

describe('NextcloudSettingPanel', () => {
  afterEach(() => {
    cleanup();
    nextcloudState.accounts = [];
    vi.clearAllMocks();
  });

  test('renders connect form and loads accounts', () => {
    render(<NextcloudSettingPanel />);
    expect(
      screen.getByText('com.affine.integration.nextcloud.name')
    ).not.toBeNull();
    expect(
      screen.getByText('com.affine.integration.nextcloud.connect-title')
    ).not.toBeNull();
    expect(nextcloudState.listAccounts).toHaveBeenCalled();
  });

  test('submits manual app password connection', async () => {
    render(<NextcloudSettingPanel />);
    fireEvent.change(
      screen.getByPlaceholderText(
        'com.affine.integration.nextcloud.server-placeholder'
      ),
      { target: { value: 'https://cloud.example.com' } }
    );
    fireEvent.change(
      screen.getByPlaceholderText(
        'com.affine.integration.nextcloud.username-placeholder'
      ),
      { target: { value: 'alice' } }
    );
    fireEvent.change(
      screen.getByPlaceholderText(
        'com.affine.integration.nextcloud.password-placeholder'
      ),
      { target: { value: 'app-password' } }
    );
    fireEvent.click(
      screen.getByText('com.affine.integration.nextcloud.app-password')
    );
    expect(nextcloudState.linkAccount).toHaveBeenCalled();
  });
});
