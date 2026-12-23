export type NextcloudAccount = {
  id: string;
  serverUrl: string;
  username: string;
  rootFolder: string;
  createdAt: string;
  updatedAt: string;
};

export type NextcloudFileRef = {
  accountId: string;
  fileId: string;
  path: string;
  name: string;
  mime: string | null;
  size: number | null;
  etag: string | null;
  webUrl: string;
};

export type NextcloudFolderEntry = {
  path: string;
  name: string;
  isFolder: true;
};

export type NextcloudBrowseResult = {
  path: string;
  folders: NextcloudFolderEntry[];
  files: NextcloudFileRef[];
};

export type NextcloudLoginFlow = {
  loginUrl: string;
  pollToken: string;
  pollEndpoint: string;
};

export type LinkNextcloudAccountInput = {
  serverUrl: string;
  username: string;
  appPassword: string;
  rootFolder?: string | null;
};
