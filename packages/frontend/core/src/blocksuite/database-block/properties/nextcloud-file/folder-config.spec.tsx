/**
 * @vitest-environment happy-dom
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { NextcloudAccount } from '../../../../modules/integration/types/nextcloud';

const i18n = vi.hoisted(
  () =>
    new Proxy(
      {},
      {
        get: (_target, key: string) => () => key,
      }
    )
);

vi.mock('@affine/i18n', () => ({
  useI18n: () => i18n,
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
}));

import { NextcloudFolderConfig } from './folder-config';

const account: NextcloudAccount = {
  id: 'acc-1',
  serverUrl: 'https://cloud.example.com',
  username: 'alice',
  rootFolder: '/AFFiNE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('NextcloudFolderConfig', () => {
  afterEach(() => {
    cleanup();
  });

  test('saves a normalized column folder and can clear it', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <NextcloudFolderConfig data={{}} account={account} onChange={onChange} />
    );

    fireEvent.change(screen.getByPlaceholderText('/AFFiNE'), {
      target: { value: 'AFFiNE/Receipts' },
    });
    fireEvent.click(
      screen.getByText('com.affine.database.nextcloud-file.default-folder-save')
    );
    expect(onChange).toHaveBeenCalledWith({
      defaultFolder: '/AFFiNE/Receipts',
    });

    rerender(
      <NextcloudFolderConfig
        data={{ defaultFolder: '/AFFiNE/Receipts' }}
        account={account}
        onChange={onChange}
      />
    );
    fireEvent.click(
      screen.getByText(
        'com.affine.database.nextcloud-file.default-folder-clear'
      )
    );
    expect(onChange).toHaveBeenLastCalledWith({});
  });
});
