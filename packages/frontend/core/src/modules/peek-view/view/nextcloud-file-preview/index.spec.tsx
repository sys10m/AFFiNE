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

const nextcloud = vi.hoisted(() => ({
  fetchPreview: vi.fn(async () => new Blob(['img'], { type: 'image/png' })),
  fetchContent: vi.fn(async () => new Blob(['hello'], { type: 'text/plain' })),
}));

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
  }: {
    children: React.ReactNode;
    onClick?: () => void;
  }) => <button onClick={onClick}>{children}</button>,
  Loading: () => <div>loading</div>,
}));

vi.mock('@toeverything/infra', () => ({
  useService: () => nextcloud,
}));

vi.mock('@affine/core/modules/integration', () => ({
  NextcloudService: class NextcloudService {},
}));

import { NextcloudFilePreviewPeekView } from './index';

describe('NextcloudFilePreviewPeekView', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  test('previews text content and opens the file in Nextcloud', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);

    render(
      <NextcloudFilePreviewPeekView
        file={{
          accountId: 'acc-1',
          fileId: '7',
          path: '/AFFiNE/notes.txt',
          name: 'notes.txt',
          mime: 'text/plain',
          size: 5,
          etag: null,
          webUrl: 'https://cloud.example.com/f/7',
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('hello')).not.toBeNull();
    });
    fireEvent.click(
      screen.getAllByText('com.affine.database.nextcloud-file.open')[0]
    );
    expect(open).toHaveBeenCalledWith(
      'https://cloud.example.com/f/7',
      '_blank',
      'noopener,noreferrer'
    );
  });

  test('falls back to Open in Nextcloud for unsupported files', async () => {
    render(
      <NextcloudFilePreviewPeekView
        file={{
          accountId: 'acc-1',
          fileId: '8',
          path: '/AFFiNE/archive.zip',
          name: 'archive.zip',
          mime: 'application/zip',
          size: 9,
          etag: null,
          webUrl: 'https://cloud.example.com/f/8',
        }}
      />
    );

    expect(
      screen.getByText('com.affine.database.nextcloud-file.preview-unavailable')
    ).not.toBeNull();
    expect(
      screen.getAllByText('com.affine.database.nextcloud-file.open').length
    ).toBeGreaterThan(0);
  });
});
