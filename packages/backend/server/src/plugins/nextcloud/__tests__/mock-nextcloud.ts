import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';

type Node = {
  name: string;
  isFolder: boolean;
  mime: string;
  content: Buffer;
  fileId: string;
  etag: string;
  children: Map<string, Node>;
};

const xmlEscape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const encodeHref = (path: string) =>
  path
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');

export type MockNextcloudOptions = {
  username?: string;
  password?: string;
  loginFlowPendingPolls?: number;
};

export async function createMockNextcloud(options: MockNextcloudOptions = {}) {
  const username = options.username ?? 'alice';
  const password = options.password ?? 'app-password';
  const authHeader = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
  let nextFileId = 100;
  let pendingPolls = options.loginFlowPendingPolls ?? 1;
  const pollToken = 'poll-token';
  const requests: Array<{ method: string; url: string; body: string }> = [];

  const root: Node = {
    name: '',
    isFolder: true,
    mime: 'httpd/unix-directory',
    content: Buffer.alloc(0),
    fileId: String(nextFileId++),
    etag: '"root"',
    children: new Map(),
  };

  const davPrefix = `/remote.php/dav/files/${username}`;

  const getNode = (userPath: string) => {
    const segments = userPath.split('/').filter(Boolean);
    let current = root;
    for (const segment of segments) {
      const child = current.children.get(segment);
      if (!child) {
        return null;
      }
      current = child;
    }
    return current;
  };

  const ensureFolder = (userPath: string) => {
    const segments = userPath.split('/').filter(Boolean);
    let current = root;
    let created = false;
    for (const segment of segments) {
      let child = current.children.get(segment);
      if (!child) {
        child = {
          name: segment,
          isFolder: true,
          mime: 'httpd/unix-directory',
          content: Buffer.alloc(0),
          fileId: String(nextFileId++),
          etag: `"${nextFileId}"`,
          children: new Map(),
        };
        current.children.set(segment, child);
        created = true;
      }
      current = child;
    }
    return created;
  };

  const findByFileId = (
    fileId: string,
    node: Node = root,
    path = ''
  ): { node: Node; path: string } | null => {
    if (node.fileId === fileId) {
      return { node, path: path || '/' };
    }
    for (const child of node.children.values()) {
      const childPath = `${path}/${child.name}`;
      const found = findByFileId(fileId, child, childPath);
      if (found) {
        return found;
      }
    }
    return null;
  };

  const renderProp = (node: Node, href: string) => {
    const collection = node.isFolder ? '<d:collection />' : '';
    return `<d:response>
      <d:href>${xmlEscape(href)}</d:href>
      <d:propstat>
        <d:prop>
          <d:displayname>${xmlEscape(node.name)}</d:displayname>
          <d:getcontenttype>${xmlEscape(node.mime)}</d:getcontenttype>
          <d:getcontentlength>${node.isFolder ? 0 : node.content.length}</d:getcontentlength>
          <d:getetag>${xmlEscape(node.etag)}</d:getetag>
          <d:resourcetype>${collection}</d:resourcetype>
          <oc:fileid>${xmlEscape(node.fileId)}</oc:fileid>
        </d:prop>
        <d:status>HTTP/1.1 200 OK</d:status>
      </d:propstat>
    </d:response>`;
  };

  const collectSearch = (
    node: Node,
    path: string,
    predicate: (node: Node, path: string) => boolean,
    out: Array<{ node: Node; path: string }>
  ) => {
    if (path && predicate(node, path)) {
      out.push({ node, path });
    }
    if (node.isFolder) {
      for (const child of node.children.values()) {
        collectSearch(child, `${path}/${child.name}`, predicate, out);
      }
    }
  };

  const server = createServer(
    async (req: IncomingMessage, res: ServerResponse) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.from(chunk));
      }
      const rawBody = Buffer.concat(chunks);
      const body = rawBody.toString('utf-8');
      requests.push({
        method: req.method ?? '',
        url: req.url ?? '',
        body,
      });

      const url = new URL(req.url ?? '/', 'http://localhost');

      if (req.method === 'POST' && url.pathname === '/index.php/login/v2') {
        const address = server.address() as AddressInfo;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            poll: {
              token: pollToken,
              endpoint: `http://127.0.0.1:${address.port}/index.php/login/v2/poll`,
            },
            login: `http://127.0.0.1:${address.port}/index.php/login/v2/flow`,
          })
        );
        return;
      }

      if (
        req.method === 'POST' &&
        url.pathname === '/index.php/login/v2/poll'
      ) {
        if (pendingPolls > 0) {
          pendingPolls -= 1;
          res.writeHead(404);
          res.end();
          return;
        }
        const address = server.address() as AddressInfo;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            server: `http://127.0.0.1:${address.port}`,
            loginName: username,
            appPassword: password,
          })
        );
        return;
      }

      if (req.headers.authorization !== authHeader) {
        res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Nextcloud"' });
        res.end();
        return;
      }

      if (req.method === 'GET' && url.pathname === '/core/preview') {
        const fileId = url.searchParams.get('fileId') ?? '';
        const found = findByFileId(fileId);
        if (!found) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'image/png' });
        res.end(Buffer.from(`preview:${found.node.fileId}`));
        return;
      }

      if (req.method === 'SEARCH' && url.pathname === '/remote.php/dav/') {
        const matches: Array<{ node: Node; path: string }> = [];
        const fileIdMatch = body.match(/<d:literal>([^<]*)<\/d:literal>/);
        const literal = fileIdMatch?.[1] ?? '';
        if (body.includes('oc:fileid') && body.includes('<d:eq>')) {
          collectSearch(root, '', node => node.fileId === literal, matches);
        } else {
          const needle = literal.replace(/%/g, '').toLowerCase();
          collectSearch(
            root,
            '',
            node => node.name.toLowerCase().includes(needle),
            matches
          );
        }
        const xml = `<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${matches
  .map(match => renderProp(match.node, encodeHref(`${davPrefix}${match.path}`)))
  .join('\n')}
</d:multistatus>`;
        res.writeHead(207, { 'Content-Type': 'application/xml' });
        res.end(xml);
        return;
      }

      if (!url.pathname.startsWith(davPrefix)) {
        res.writeHead(404);
        res.end();
        return;
      }

      const userPath = decodeURIComponent(
        url.pathname.slice(davPrefix.length) || '/'
      );

      if (req.method === 'MKCOL') {
        const parentPath = userPath.split('/').slice(0, -1).join('/') || '/';
        if (parentPath !== '/' && !getNode(parentPath)?.isFolder) {
          res.writeHead(409);
          res.end();
          return;
        }
        if (getNode(userPath)) {
          res.writeHead(405);
          res.end();
          return;
        }
        ensureFolder(userPath);
        res.writeHead(201);
        res.end();
        return;
      }

      if (req.method === 'MOVE') {
        const destination = String(req.headers.destination ?? '');
        if (!destination) {
          res.writeHead(400);
          res.end();
          return;
        }
        const destUrl = new URL(destination, 'http://localhost');
        if (!destUrl.pathname.startsWith(davPrefix)) {
          res.writeHead(409);
          res.end();
          return;
        }
        const destPath = decodeURIComponent(
          destUrl.pathname.slice(davPrefix.length) || '/'
        );
        const source = getNode(userPath);
        if (!source) {
          res.writeHead(404);
          res.end();
          return;
        }
        const sourceSegments = userPath.split('/').filter(Boolean);
        const sourceName = sourceSegments.pop();
        if (!sourceName) {
          res.writeHead(400);
          res.end();
          return;
        }
        const sourceParentPath = sourceSegments.length
          ? `/${sourceSegments.join('/')}`
          : '/';
        const sourceParent = getNode(sourceParentPath);
        const destSegments = destPath.split('/').filter(Boolean);
        const destName = destSegments.pop();
        if (!destName) {
          res.writeHead(400);
          res.end();
          return;
        }
        const destParentPath = `/${destSegments.join('/')}`;
        ensureFolder(destParentPath === '/' ? '/' : destParentPath);
        const destParent = getNode(
          destParentPath === '/' ? '/' : destParentPath
        );
        if (!sourceParent?.isFolder || !destParent?.isFolder) {
          res.writeHead(409);
          res.end();
          return;
        }
        sourceParent.children.delete(sourceName);
        source.name = destName;
        source.etag = `"${nextFileId++}"`;
        destParent.children.set(destName, source);
        res.writeHead(201);
        res.end();
        return;
      }

      if (req.method === 'DELETE') {
        const segments = userPath.split('/').filter(Boolean);
        const name = segments.pop();
        const parentPath = segments.length ? `/${segments.join('/')}` : '/';
        const parent = getNode(parentPath);
        if (!name || !parent?.children.has(name)) {
          res.writeHead(404);
          res.end();
          return;
        }
        parent.children.delete(name);
        res.writeHead(204);
        res.end();
        return;
      }

      if (req.method === 'PUT') {
        const segments = userPath.split('/').filter(Boolean);
        const filename = segments.pop();
        if (!filename) {
          res.writeHead(400);
          res.end();
          return;
        }
        const parentPath = `/${segments.join('/')}`;
        const parent = getNode(parentPath === '/' ? '/' : parentPath);
        if (!parent?.isFolder) {
          res.writeHead(409);
          res.end();
          return;
        }
        const existing = parent.children.get(filename);
        const node: Node = existing ?? {
          name: filename,
          isFolder: false,
          mime: String(
            req.headers['content-type'] ?? 'application/octet-stream'
          ),
          content: Buffer.alloc(0),
          fileId: String(nextFileId++),
          etag: `"${nextFileId}"`,
          children: new Map(),
        };
        node.content = rawBody;
        node.mime = String(req.headers['content-type'] ?? node.mime);
        node.isFolder = false;
        parent.children.set(filename, node);
        res.writeHead(existing ? 204 : 201);
        res.end();
        return;
      }

      if (req.method === 'GET') {
        const node = getNode(userPath);
        if (!node || node.isFolder) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, {
          'Content-Type': node.mime,
          'Content-Length': String(node.content.length),
        });
        res.end(node.content);
        return;
      }

      if (req.method === 'PROPFIND') {
        const node = getNode(userPath);
        if (!node) {
          res.writeHead(404);
          res.end();
          return;
        }
        const depth = req.headers.depth === '1' ? 1 : 0;
        const hrefBase = encodeHref(
          `${davPrefix}${userPath === '/' ? '' : userPath}`
        );
        const responses = [
          renderProp(node, node.isFolder ? `${hrefBase}/` : hrefBase),
        ];
        if (depth === 1 && node.isFolder) {
          for (const child of node.children.values()) {
            const childHref = encodeHref(
              `${davPrefix}${userPath === '/' ? '' : userPath}/${child.name}`
            );
            responses.push(
              renderProp(child, child.isFolder ? `${childHref}/` : childHref)
            );
          }
        }
        res.writeHead(207, { 'Content-Type': 'application/xml' });
        res.end(`<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
${responses.join('\n')}
</d:multistatus>`);
        return;
      }

      res.writeHead(405);
      res.end();
    }
  );

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    server,
    baseUrl: `http://127.0.0.1:${port}`,
    username,
    password,
    requests,
    async move(fromPath: string, toPath: string) {
      const response = await fetch(
        `http://127.0.0.1:${port}${davPrefix}${fromPath
          .split('/')
          .map(segment => encodeURIComponent(segment))
          .join('/')}`,
        {
          method: 'MOVE',
          headers: {
            Authorization: authHeader,
            Destination: `http://127.0.0.1:${port}${davPrefix}${toPath
              .split('/')
              .map(segment => encodeURIComponent(segment))
              .join('/')}`,
          },
        }
      );
      if (!response.ok && response.status !== 201 && response.status !== 204) {
        throw new Error(`Mock Nextcloud MOVE failed (${response.status})`);
      }
    },
    seedFile(path: string, content: string, mime = 'text/plain') {
      const segments = path.split('/').filter(Boolean);
      const filename = segments.pop();
      if (!filename) {
        throw new Error('filename required');
      }
      ensureFolder(`/${segments.join('/')}`);
      const parent = getNode(`/${segments.join('/')}`)!;
      parent.children.set(filename, {
        name: filename,
        isFolder: false,
        mime,
        content: Buffer.from(content),
        fileId: String(nextFileId++),
        etag: `"${nextFileId}"`,
        children: new Map(),
      });
    },
  };
}
