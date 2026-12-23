import type { Framework } from '@toeverything/infra';

import { WorkspaceServerService } from '../cloud';
import { WorkspaceDBService } from '../db';
import { DocScope, DocService, DocsService } from '../doc';
import { GlobalState } from '../storage';
import { TagService } from '../tag';
import { WorkspaceScope, WorkspaceService } from '../workspace';
import { CalendarIntegration } from './entities/calendar';
import { ReadwiseIntegration } from './entities/readwise';
import { ReadwiseCrawler } from './entities/readwise-crawler';
import { IntegrationWriter } from './entities/writer';
import { IntegrationService } from './services/integration';
import { IntegrationPropertyService } from './services/integration-property';
import { NextcloudService } from './services/nextcloud';
import { CalendarStore } from './store/calendar';
import { IntegrationRefStore } from './store/integration-ref';
import { ReadwiseStore } from './store/readwise';

export { IntegrationService };
export { CalendarIntegration } from './entities/calendar';
export { NextcloudService } from './services/nextcloud';
export type { CalendarEvent } from './type';
export type {
  LinkNextcloudAccountInput,
  NextcloudAccount,
  NextcloudBrowseResult,
  NextcloudFileRef,
  NextcloudFolderEntry,
  NextcloudLoginFlow,
} from './types/nextcloud';
export {
  type NextcloudFileColumnData,
  normalizeNextcloudFolder,
  parseNextcloudFileColumnData,
  resolveNextcloudColumnAccount,
  resolveNextcloudColumnFolder,
} from './utils/nextcloud-folder';
export {
  isNextcloudFileMissingError,
  mergeNextcloudFileRef,
  nextcloudFileRefChanged,
  nextcloudMetaKey,
  NextcloudMetaRefreshCache,
} from './utils/nextcloud-meta-refresh';
export {
  nextcloudContentPath,
  nextcloudFilesPath,
  nextcloudMetaPath,
  nextcloudPreviewPath,
  nextcloudUploadPath,
} from './utils/nextcloud-urls';
export { IntegrationTypeIcon } from './views/icon';
export { DocIntegrationPropertiesTable } from './views/properties-table';

export function configureIntegrationModule(framework: Framework) {
  framework
    .scope(WorkspaceScope)
    .store(IntegrationRefStore, [WorkspaceDBService, DocsService])
    .store(ReadwiseStore, [
      GlobalState,
      WorkspaceService,
      WorkspaceServerService,
    ])
    .service(IntegrationService)
    .entity(ReadwiseCrawler, [ReadwiseStore])
    .entity(IntegrationWriter, [WorkspaceService, TagService])
    .entity(ReadwiseIntegration, [
      IntegrationRefStore,
      ReadwiseStore,
      DocsService,
    ])
    .store(CalendarStore, [WorkspaceService, WorkspaceServerService])
    .entity(CalendarIntegration, [CalendarStore])
    .service(NextcloudService, [WorkspaceServerService])
    .scope(DocScope)
    .service(IntegrationPropertyService, [DocService]);
}
