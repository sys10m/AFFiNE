/**
 * @vitest-environment happy-dom
 */

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

const nextcloudState = vi.hoisted(() => ({
  accounts: [
    {
      id: 'acc-1',
      serverUrl: 'https://cloud.example.com',
      username: 'alice',
      rootFolder: '/AFFiNE',
    },
  ],
  listAccounts: vi.fn(async () => nextcloudState.accounts),
  browse: vi.fn(async () => ({
    path: '/',
    folders: [],
    files: [
      {
        accountId: 'acc-1',
        fileId: '42',
        path: '/notes.md',
        name: 'notes.md',
        mime: 'text/markdown',
        size: 12,
        etag: null,
        webUrl: 'https://cloud.example.com/f/42',
      },
    ],
  })),
  search: vi.fn(),
  upload: vi.fn(async () => ({
    accountId: 'acc-1',
    fileId: '99',
    path: '/AFFiNE/upload.txt',
    name: 'upload.txt',
    mime: 'text/plain',
    size: 4,
    etag: null,
    webUrl: 'https://cloud.example.com/f/99',
  })),
}));

vi.mock('@affine/core/modules/integration/services/nextcloud', () => ({
  NextcloudService: class NextcloudService {},
}));

vi.mock('@toeverything/infra', () => ({
  useService: () => nextcloudState,
  useLiveData: () => nextcloudState.accounts,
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

vi.mock('@affine/component', () => ({
  Modal: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div>{children}</div> : null,
  Button: ({
    children,
    onClick,
    ...props
  }: {
    children: React.ReactNode;
    onClick?: () => void;
  }) => (
    <button onClick={onClick} {...props}>
      {children}
    </button>
  ),
  Input: () => <input />,
  Loading: () => <div>loading</div>,
}));

vi.mock('@blocksuite/icons/rc', () => ({
  FileIcon: () => <span>file-icon</span>,
  FolderIcon: () => <span>folder-icon</span>,
}));

vi.mock('@blocksuite/affine/shared/utils', () => ({
  openFilesWith: vi.fn(async () => [
    new File(['demo'], 'upload.txt', { type: 'text/plain' }),
  ]),
}));

import { NextcloudSlashPickerHost } from './picker-host';

describe('NextcloudSlashPickerHost', () => {
  afterEach(() => {
    cleanup();
  });

  test('reuses the Nextcloud picker and inserts the selected file', async () => {
    const onSelect = vi.fn();
    render(
      <NextcloudSlashPickerHost
        open
        onClose={vi.fn()}
        onSelect={onSelect}
        onConnect={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('nextcloud-file-42')).not.toBeNull();
    });
    fireEvent.click(screen.getByTestId('nextcloud-file-42'));
    fireEvent.click(
      screen.getByText('com.affine.database.nextcloud-file.add-selected')
    );
    expect(onSelect).toHaveBeenCalledWith([
      expect.objectContaining({ fileId: '42' }),
    ]);
  });

  test('uploads a file through the picker upload option', async () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(
      <NextcloudSlashPickerHost
        open
        onClose={onClose}
        onSelect={onSelect}
        onConnect={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('nextcloud-file-picker-upload')).not.toBeNull();
    });
    fireEvent.click(screen.getByTestId('nextcloud-file-picker-upload'));
    await waitFor(() => {
      expect(nextcloudState.upload).toHaveBeenCalled();
    });
    expect(onSelect).toHaveBeenCalledWith([
      expect.objectContaining({ fileId: '99' }),
    ]);
    expect(onClose).toHaveBeenCalled();
  });
});
