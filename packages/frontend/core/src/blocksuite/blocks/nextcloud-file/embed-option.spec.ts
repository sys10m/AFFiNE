import { describe, expect, test } from 'vitest';

import { createNextcloudEmbedOptions } from './embed-option';
import { NextcloudFileBlockFlavour } from './model';

describe('Nextcloud embed option provider config', () => {
  test('matches connected Nextcloud file URLs as citation cards', () => {
    const options = createNextcloudEmbedOptions({
      matchesUrl: (url: string) =>
        url.startsWith('https://cloud.example.com/f/'),
    } as never);

    expect(options.flavour).toBe(NextcloudFileBlockFlavour);
    expect(options.viewType).toBe('card');
    expect(options.styles[0]).toBe('citation');
    expect(options.matchUrl?.('https://cloud.example.com/f/42')).toBe(true);
    expect(options.matchUrl?.('https://youtube.com/watch?v=1')).toBe(false);
  });
});
