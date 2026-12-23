/**
 * @vitest-environment happy-dom
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { NextcloudFileRef } from '../../../modules/integration/types/nextcloud';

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

vi.mock('@blocksuite/icons/rc', () => ({
  FileIcon: () => <span>file-icon</span>,
}));

vi.mock('@affine/component', () => ({
  Button: ({
    children,
    onClick,
  }: {
    children: React.ReactNode;
    onClick?: (event: React.MouseEvent) => void;
  }) => <button onClick={onClick}>{children}</button>,
}));

import { NextcloudFileCard } from './card';

const file: NextcloudFileRef = {
  accountId: 'acc-1',
  fileId: '42',
  path: '/AFFiNE/notes.md',
  name: 'notes.md',
  mime: 'text/markdown',
  size: 128,
  etag: null,
  webUrl: 'https://cloud.example.com/f/42',
};

describe('NextcloudFileCard', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders citation metadata and opens preview on click', () => {
    const onPreview = vi.fn();
    const onOpenInNextcloud = vi.fn();
    render(
      <NextcloudFileCard
        file={file}
        url={file.webUrl}
        status="ready"
        onPreview={onPreview}
        onOpenInNextcloud={onOpenInNextcloud}
      />
    );

    expect(screen.getByTestId('nextcloud-file-card-title').textContent).toBe(
      'notes.md'
    );
    expect(screen.getByTestId('nextcloud-file-card-badge').textContent).toBe(
      'com.affine.note.nextcloud-file.badge'
    );
    expect(
      screen.getByTestId('nextcloud-file-card-meta').textContent
    ).toContain('AFFiNE / notes.md');
    expect(
      screen.getByTestId('nextcloud-file-card-meta').textContent
    ).toContain('text/markdown');

    fireEvent.click(screen.getByTestId('nextcloud-file-card'));
    expect(onPreview).toHaveBeenCalledWith(file);

    fireEvent.click(screen.getByTestId('nextcloud-file-card-open'));
    expect(onOpenInNextcloud).toHaveBeenCalledWith(file);
  });

  test('shows unconnected fallback and connect action', () => {
    const onConnect = vi.fn();
    render(
      <NextcloudFileCard
        file={null}
        url="https://cloud.example.com/f/42"
        status="unconnected"
        onPreview={vi.fn()}
        onOpenInNextcloud={vi.fn()}
        onConnect={onConnect}
      />
    );

    expect(screen.getByTestId('nextcloud-file-card-fallback').textContent).toBe(
      'com.affine.note.nextcloud-file.unconnected'
    );
    fireEvent.click(
      screen.getByText('com.affine.database.nextcloud-file.connect')
    );
    expect(onConnect).toHaveBeenCalled();
  });

  test('shows a missing-file state and refresh action', () => {
    const onRefresh = vi.fn();
    render(
      <NextcloudFileCard
        file={file}
        url={file.webUrl}
        status="missing"
        onPreview={vi.fn()}
        onOpenInNextcloud={vi.fn()}
        onRefresh={onRefresh}
      />
    );

    expect(screen.getByTestId('nextcloud-file-card').dataset.status).toBe(
      'missing'
    );
    expect(screen.getByTestId('nextcloud-file-card-missing')).not.toBeNull();
    expect(screen.getByTestId('nextcloud-file-card-fallback').textContent).toBe(
      'com.affine.note.nextcloud-file.missing'
    );
    fireEvent.click(screen.getByTestId('nextcloud-file-card-refresh'));
    expect(onRefresh).toHaveBeenCalled();
  });

  test('shows metadata fallback copy when resolve fails', () => {
    render(
      <NextcloudFileCard
        file={{
          ...file,
          path: '',
          name: 'Nextcloud file 42',
        }}
        url={file.webUrl}
        status="fallback"
        onPreview={vi.fn()}
        onOpenInNextcloud={vi.fn()}
      />
    );

    expect(screen.getByTestId('nextcloud-file-card').dataset.status).toBe(
      'fallback'
    );
    expect(
      screen.getByTestId('nextcloud-file-card-open').getAttribute('href')
    ).toBe(file.webUrl);
  });
});
