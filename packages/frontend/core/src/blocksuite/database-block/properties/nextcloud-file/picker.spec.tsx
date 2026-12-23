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

import type { NextcloudBrowseResult } from '../../../../modules/integration/types/nextcloud';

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
  Modal: ({
    open,
    children,
    title,
  }: {
    open: boolean;
    children: React.ReactNode;
    title?: React.ReactNode;
  }) =>
    open ? (
      <div>
        <div>{title}</div>
        {children}
      </div>
    ) : null,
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
  Loading: () => <div>loading</div>,
}));

vi.mock('@blocksuite/icons/rc', () => ({
  FileIcon: () => <span>file-icon</span>,
  FolderIcon: () => <span>folder-icon</span>,
}));

import { NextcloudFilePicker } from './picker';

const rootListing: NextcloudBrowseResult = {
  path: '/',
  folders: [{ path: '/Docs', name: 'Docs', isFolder: true }],
  files: [
    {
      accountId: 'acc-1',
      fileId: '1',
      path: '/readme.txt',
      name: 'readme.txt',
      mime: 'text/plain',
      size: 10,
      etag: null,
      webUrl: 'https://cloud.example.com/f/1',
    },
  ],
};

const docsListing: NextcloudBrowseResult = {
  path: '/Docs',
  folders: [],
  files: [
    {
      accountId: 'acc-1',
      fileId: '2',
      path: '/Docs/spec.pdf',
      name: 'spec.pdf',
      mime: 'application/pdf',
      size: 20,
      etag: null,
      webUrl: 'https://cloud.example.com/f/2',
    },
  ],
};

describe('NextcloudFilePicker', () => {
  afterEach(() => {
    cleanup();
  });

  test('shows the unconnected state', () => {
    const onConnect = vi.fn();
    render(
      <NextcloudFilePicker
        open
        accountId={null}
        connected={false}
        client={{
          browse: vi.fn(),
          search: vi.fn(),
        }}
        onClose={vi.fn()}
        onSelect={vi.fn()}
        onConnect={onConnect}
      />
    );

    expect(
      screen.getByTestId('nextcloud-file-picker-unconnected')
    ).not.toBeNull();
    fireEvent.click(
      screen.getByText('com.affine.database.nextcloud-file.connect')
    );
    expect(onConnect).toHaveBeenCalled();
  });

  test('navigates folders, searches, and selects files', async () => {
    const browse = vi.fn(async (_accountId: string, path?: string) =>
      path === '/Docs' ? docsListing : rootListing
    );
    const search = vi.fn(async () => docsListing);
    const onSelect = vi.fn();

    render(
      <NextcloudFilePicker
        open
        accountId="acc-1"
        connected
        client={{ browse, search }}
        onClose={vi.fn()}
        onSelect={onSelect}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('nextcloud-folder-Docs')).not.toBeNull();
    });
    fireEvent.click(screen.getByTestId('nextcloud-folder-Docs'));
    await waitFor(() => {
      expect(screen.getByTestId('nextcloud-file-2')).not.toBeNull();
    });

    fireEvent.change(
      screen.getByPlaceholderText(
        'com.affine.database.nextcloud-file.search-placeholder'
      ),
      { target: { value: 'spec' } }
    );
    fireEvent.click(
      screen.getByText('com.affine.database.nextcloud-file.search')
    );
    await waitFor(() => {
      expect(search).toHaveBeenCalledWith('acc-1', 'spec');
    });

    fireEvent.click(screen.getByTestId('nextcloud-file-2'));
    fireEvent.click(
      screen.getByText('com.affine.database.nextcloud-file.add-selected')
    );
    expect(onSelect).toHaveBeenCalledWith([docsListing.files[0]]);
  });

  test('opens in the column default folder', async () => {
    const browse = vi.fn(async (_accountId: string, path?: string) =>
      path === '/AFFiNE/Receipts'
        ? {
            path: '/AFFiNE/Receipts',
            folders: [],
            files: [],
          }
        : rootListing
    );

    render(
      <NextcloudFilePicker
        open
        accountId="acc-1"
        connected
        initialPath="/AFFiNE/Receipts"
        client={{ browse, search: vi.fn() }}
        onClose={vi.fn()}
        onSelect={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(browse).toHaveBeenCalledWith('acc-1', '/AFFiNE/Receipts');
    });
    expect(screen.getByTestId('nextcloud-file-picker-path').textContent).toBe(
      '/AFFiNE/Receipts'
    );
  });

  test('shows an empty folder state', async () => {
    render(
      <NextcloudFilePicker
        open
        accountId="acc-1"
        connected
        client={{
          browse: vi.fn(async () => ({ path: '/', folders: [], files: [] })),
          search: vi.fn(),
        }}
        onClose={vi.fn()}
        onSelect={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('nextcloud-file-picker-empty')).not.toBeNull();
    });
  });
});
