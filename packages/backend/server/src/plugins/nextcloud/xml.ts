import { XMLParser } from 'fast-xml-parser';

const XML_PARSER = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  removeNSPrefix: true,
  textNodeName: 'text',
  parseTagValue: false,
  trimValues: true,
});

export type DavResource = {
  href: string;
  path: string;
  name: string;
  isFolder: boolean;
  mime: string | null;
  size: number | null;
  etag: string | null;
  fileId: string | null;
};

export const toArray = <T>(value?: T | T[] | null): T[] => {
  if (value === undefined || value === null || value === '') {
    return [];
  }
  return Array.isArray(value) ? value : [value];
};

export const readText = (value: unknown): string | null => {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const text = String(value);
    return text.length ? text : null;
  }
  if (typeof value === 'object' && 'text' in value) {
    const text = (value as { text?: unknown }).text;
    if (text === undefined || text === null) {
      return null;
    }
    const rendered = String(text);
    return rendered.length ? rendered : null;
  }
  return null;
};

const parseStatusCode = (value: unknown): number | null => {
  const text = readText(value ?? null) ?? (value ? String(value) : null);
  if (!text) {
    return null;
  }
  const match = text.match(/\s(\d{3})\s/);
  return match ? Number(match[1]) : null;
};

const getPropstat = (response: any) => {
  const propstats = toArray(response?.propstat);
  if (!propstats.length) {
    return null;
  }
  for (const propstat of propstats) {
    const statusCode = parseStatusCode(propstat.status);
    if (!statusCode || (statusCode >= 200 && statusCode < 300)) {
      return propstat.prop ?? null;
    }
  }
  return propstats[0]?.prop ?? null;
};

const hasCollection = (value: unknown): boolean => {
  if (!value) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some(item => hasCollection(item));
  }
  if (typeof value === 'string') {
    return value.toLowerCase() === 'collection';
  }
  if (typeof value === 'object') {
    return 'collection' in value;
  }
  return false;
};

export const decodeDavPath = (href: string) => {
  try {
    return decodeURIComponent(href);
  } catch {
    return href;
  }
};

export const hrefToPath = (href: string, davRootPath: string) => {
  const decodedHref = decodeDavPath(href.split('?')[0] ?? href);
  const decodedRoot = decodeDavPath(davRootPath);
  const normalizedHref = decodedHref.endsWith('/')
    ? decodedHref.slice(0, -1)
    : decodedHref;
  const normalizedRoot = decodedRoot.endsWith('/')
    ? decodedRoot.slice(0, -1)
    : decodedRoot;

  if (normalizedHref === normalizedRoot) {
    return '/';
  }
  if (normalizedHref.startsWith(`${normalizedRoot}/`)) {
    return normalizedHref.slice(normalizedRoot.length) || '/';
  }

  const filesMarker = '/remote.php/dav/files/';
  const markerIndex = normalizedHref.indexOf(filesMarker);
  if (markerIndex >= 0) {
    const rest = normalizedHref.slice(markerIndex + filesMarker.length);
    const slash = rest.indexOf('/');
    return slash >= 0 ? rest.slice(slash) || '/' : '/';
  }

  return normalizedHref.startsWith('/') ? normalizedHref : `/${normalizedHref}`;
};

export const parseMultistatus = (xml: string) => {
  const parsed = XML_PARSER.parse(xml);
  const multistatus = parsed.multistatus ?? parsed['D:multistatus'] ?? parsed;
  return toArray(multistatus?.response);
};

export const parseDavResources = (
  xml: string,
  davRootPath: string
): DavResource[] => {
  const resources: DavResource[] = [];
  for (const item of parseMultistatus(xml)) {
    const href = readText(item?.href ?? null);
    if (!href) {
      continue;
    }
    const prop = getPropstat(item);
    const path = hrefToPath(href, davRootPath);
    const pathSegments = path.split('/').filter(Boolean);
    const nameFromPath =
      path === '/'
        ? ''
        : pathSegments.find((_, index) => index === pathSegments.length - 1);
    const displayName = readText(prop?.displayname ?? null);
    const isFolder = hasCollection(prop?.resourcetype);
    const sizeText = readText(prop?.getcontentlength ?? null);
    const size = sizeText !== null && sizeText !== '' ? Number(sizeText) : null;

    resources.push({
      href,
      path,
      name: displayName || nameFromPath || '',
      isFolder,
      mime: readText(prop?.getcontenttype ?? null),
      size: Number.isFinite(size) ? size : null,
      etag: readText(prop?.getetag ?? null),
      fileId: readText(prop?.fileid ?? prop?.['oc:fileid'] ?? null),
    });
  }
  return resources;
};

export const PROPFIND_FILE_PROPS = `<?xml version="1.0" encoding="UTF-8"?>
<d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns" xmlns:nc="http://nextcloud.org/ns">
  <d:prop>
    <d:displayname />
    <d:getcontenttype />
    <d:getcontentlength />
    <d:getetag />
    <d:resourcetype />
    <oc:fileid />
  </d:prop>
</d:propfind>`;

export const buildSearchRequest = (params: {
  scopeHref: string;
  whereXml: string;
}) => `<?xml version="1.0" encoding="UTF-8"?>
<d:searchrequest xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">
  <d:basicsearch>
    <d:select>
      <d:prop>
        <d:displayname />
        <d:getcontenttype />
        <d:getcontentlength />
        <d:getetag />
        <d:resourcetype />
        <oc:fileid />
      </d:prop>
    </d:select>
    <d:from>
      <d:scope>
        <d:href>${params.scopeHref}</d:href>
        <d:depth>infinity</d:depth>
      </d:scope>
    </d:from>
    <d:where>
      ${params.whereXml}
    </d:where>
  </d:basicsearch>
</d:searchrequest>`;
