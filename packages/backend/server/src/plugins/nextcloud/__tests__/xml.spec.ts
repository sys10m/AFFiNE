import ava from 'ava';

import { hrefToPath, parseDavResources } from '../xml';

const test = ava.serial;
const davRoot = '/remote.php/dav/files/alice';

test('parses nested paths, special characters, and optional fields', t => {
  const xml = `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
  <d:response>
    <d:href>/remote.php/dav/files/alice/AFFiNE/</d:href>
    <d:propstat>
      <d:prop>
        <d:displayname>AFFiNE</d:displayname>
        <d:resourcetype><d:collection /></d:resourcetype>
        <oc:fileid>1</oc:fileid>
      </d:prop>
      <d:status>HTTP/1.1 200 OK</d:status>
    </d:propstat>
  </d:response>
  <d:response>
    <d:href>/remote.php/dav/files/alice/AFFiNE/notes/Q%26A%20%3Cdraft%3E.txt</d:href>
    <d:propstat>
      <d:prop>
        <d:getetag>"abc"</d:getetag>
        <d:resourcetype />
        <oc:fileid>42</oc:fileid>
      </d:prop>
      <d:status>HTTP/1.1 200 OK</d:status>
    </d:propstat>
  </d:response>
  <d:response>
    <d:href>/remote.php/dav/files/alice/AFFiNE/empty.bin</d:href>
    <d:propstat>
      <d:prop>
        <d:displayname>empty.bin</d:displayname>
        <d:resourcetype />
      </d:prop>
      <d:status>HTTP/1.1 200 OK</d:status>
    </d:propstat>
  </d:response>
</d:multistatus>`;

  const resources = parseDavResources(xml, davRoot);
  t.is(resources.length, 3);
  t.true(resources[0].isFolder);
  t.is(resources[1].path, '/AFFiNE/notes/Q&A <draft>.txt');
  t.is(resources[1].name, 'Q&A <draft>.txt');
  t.is(resources[1].fileId, '42');
  t.is(resources[1].etag, '"abc"');
  t.is(resources[1].mime, null);
  t.is(resources[1].size, null);
  t.is(resources[2].fileId, null);
  t.is(resources[2].name, 'empty.bin');
});

test('hrefToPath handles encoded nested folders', t => {
  t.is(
    hrefToPath(
      '/remote.php/dav/files/alice/AFFiNE/folder/sub/file.txt',
      davRoot
    ),
    '/AFFiNE/folder/sub/file.txt'
  );
});
