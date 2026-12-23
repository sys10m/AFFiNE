import ava from 'ava';

import { resolveFolderPath } from '../client';

const test = ava.serial;

test('resolves relative, absolute, and fallback Nextcloud folders', t => {
  t.is(resolveFolderPath('/AFFiNE', undefined), '/AFFiNE');
  t.is(resolveFolderPath('/AFFiNE', '/'), '/AFFiNE');
  t.is(resolveFolderPath('/AFFiNE', 'docs'), '/AFFiNE/docs');
  t.is(resolveFolderPath('/AFFiNE', '/AFFiNE/Receipts'), '/AFFiNE/Receipts');
  t.is(resolveFolderPath('/AFFiNE', '/AFFiNE/Projects/'), '/AFFiNE/Projects');
});
