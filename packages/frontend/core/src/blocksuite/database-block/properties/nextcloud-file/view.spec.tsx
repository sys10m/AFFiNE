/**
 * @vitest-environment happy-dom
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type {
  NextcloudAccount,
  NextcloudFileRef,
} from '../../../../modules/integration/types/nextcloud';

vi.mock('@blocksuite/icons/rc', () => ({
  FileIcon: () => <span>file-icon</span>,
}));

import { NextcloudFileChip } from './chips';
import { NextcloudFileCellController } from './controller';

const account: NextcloudAccount = {
  id: 'acc-1',
  serverUrl: 'https://cloud.example.com',
  username: 'alice',
  rootFolder: '/AFFiNE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const file: NextcloudFileRef = {
  accountId: 'acc-1',
  fileId: '42',
  path: '/AFFiNE/photo.png',
  name: 'photo.png',
  mime: 'image/png',
  size: 1024,
  etag: null,
  webUrl: 'https://cloud.example.com/f/42',
};

describe('Nextcloud file chips and cell actions', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders the filename and opens preview on click', () => {
    const onPreview = vi.fn();
    render(<NextcloudFileChip file={file} onPreview={onPreview} />);

    const chip = screen.getByTestId('nextcloud-file-chip-42');
    expect(chip.textContent).toContain('photo.png');
    expect(chip.getAttribute('title')).toContain('image/png');
    fireEvent.click(chip);
    expect(onPreview).toHaveBeenCalledWith(file);
  });

  test('shows a missing indicator without hiding the cached filename', () => {
    render(
      <NextcloudFileChip
        file={file}
        missing
        missingLabel="Missing or moved in Nextcloud"
        onPreview={vi.fn()}
      />
    );

    const chip = screen.getByTestId('nextcloud-file-chip-42');
    expect(chip.textContent).toContain('photo.png');
    expect(chip.dataset.missing).toBe('true');
    expect(
      screen.getByTestId('nextcloud-file-chip-missing-42').textContent
    ).toBe('Missing or moved in Nextcloud');
  });

  test('adds a chip after upload and removes the file ref', async () => {
    let value: NextcloudFileRef[] = [];
    const controller = new NextcloudFileCellController(
      () => value,
      next => {
        value = next;
      },
      {
        upload: vi.fn(async () => file),
      }
    );

    await controller.uploadFile(
      new File(['img'], 'photo.png', { type: 'image/png' }),
      account
    );

    const onPreview = vi.fn();
    const onRemove = vi.fn((removed: NextcloudFileRef) => {
      controller.removeFile(removed);
    });
    const { rerender } = render(
      <div>
        {value.map(item => (
          <div key={item.fileId}>
            <NextcloudFileChip file={item} onPreview={onPreview} />
            <button
              data-testid={`remove-${item.fileId}`}
              onClick={() => onRemove(item)}
            >
              Remove
            </button>
            <a href={item.webUrl}>Open in Nextcloud</a>
          </div>
        ))}
      </div>
    );

    expect(screen.getByTestId('nextcloud-file-chip-42')).not.toBeNull();
    expect(screen.getByText('Open in Nextcloud').getAttribute('href')).toBe(
      file.webUrl
    );

    fireEvent.click(screen.getByTestId('remove-42'));
    rerender(
      <div>
        {value.map(item => (
          <NextcloudFileChip
            key={item.fileId}
            file={item}
            onPreview={onPreview}
          />
        ))}
      </div>
    );
    expect(screen.queryByTestId('nextcloud-file-chip-42')).toBeNull();
  });
});
