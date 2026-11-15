// The public surface on TachyonCMS main, for the next release: v0.2.0's, plus drafts,
// versions, scheduled publishing and the trash (tachyon-cms/tachyoncms#57, 939571e), and
// large schema changes on the jobs worker (#189, 0c0f6f7), and uploads, storage and folders
// (the media milestone, branch feat/media-uploads).
// Copied by hand from the source as for v0.2.0-surface.mjs; re-check with
// `git show main:<file>`. Rename it after the release it becomes. Field types and options,
// operators and error statuses didn't change.
import * as v020 from './v0.2.0-surface.mjs';

// crates/tachyon-api/src/lib.rs:106-167
export const routes = [
  ...v020.routes,
  'POST /api/globals/{slug}/publish',
  'POST /api/globals/{slug}/unpublish',
  'GET /api/globals/{slug}/versions',
  'GET /api/globals/{slug}/versions/{vid}',
  'POST /api/globals/{slug}/versions/{vid}/restore',
  'GET /api/globals/{slug}/diff',
  'PUT /api/globals/{slug}/schedule',
  'GET /api/globals/{slug}/schedule',
  'DELETE /api/globals/{slug}/schedule',
  'GET /api/{collection}/trash',
  'DELETE /api/{collection}/trash',
  'DELETE /api/{collection}/trash/{id}',
  'POST /api/{collection}/trash/{id}/restore',
  'POST /api/{collection}/{id}/publish',
  'POST /api/{collection}/{id}/unpublish',
  'GET /api/{collection}/{id}/versions',
  'GET /api/{collection}/{id}/versions/{vid}',
  'POST /api/{collection}/{id}/versions/{vid}/restore',
  'GET /api/{collection}/{id}/diff',
  'PUT /api/{collection}/{id}/schedule',
  'GET /api/{collection}/{id}/schedule',
  'DELETE /api/{collection}/{id}/schedule',
  'GET /api/admin/jobs/{id}',
  'GET /api/{collection}/file/{filename}',
  'POST /api/{collection}/upload-instructions',
  'POST /api/upload-instructions',
];

// `JobsSettings` and `UploadsSettings` in crates/tachyon/src/config.rs. `[storage.<name>]`
// is a table of named sections, so its keys are listed on their own (storageKeys).
export const configKeys = [
  ...v020.configKeys,
  'jobs.workers',
  'uploads.max_file_size',
  'uploads.max_pixels',
  'uploads.temp_dir',
  'uploads.timeout',
];

// `StorageSettings` in crates/tachyon/src/config.rs, without the credential keys it refuses.
export const storageKeys = [
  'adapter',
  'root',
  'bucket',
  'container',
  'account',
  'prefix',
  'endpoint',
  'region',
  'public_url',
  'client_uploads',
  'sign_with_identity',
  'signed_downloads',
];

// `FieldKind::Upload`, and `upload` on `FieldKind::RichText`, in crates/tachyon-core/src/schema.rs.
export const fieldTypes = {
  ...v020.fieldTypes,
  upload: ['relationTo', 'hasMany', 'minRows', 'maxRows', 'filterOptions', 'displayPreview', 'maxDepth'],
  richText: [...v020.fieldTypes.richText, 'upload'],
};

// `ApiError` in crates/tachyon-api/src/error.rs adds three statuses.
export const errors = [
  ...v020.errors,
  [415, 'Unsupported media type'],
  [416, 'Range not satisfiable'],
  [429, 'Too many requests'],
];

export const { fieldOptions, operators } = v020;
