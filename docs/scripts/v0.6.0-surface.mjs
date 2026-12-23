// The public surface of TachyonCMS v0.6.0: v0.5.0's, plus the delete preview, the upload
// limits the content types builder reads, many documents' access at once
// (tachyon-cms/tachyoncms#555), and `[jobs] schema_inline_rows`. `DELETE
// /api/admin/collections/{slug}` was already listed; it now deletes collections and globals
// too. No field options, operators or error titles changed. Copied by hand from the source
// as for v0.5.0-surface.mjs; re-check with `git show v0.6.0:crates/tachyon-api/src/lib.rs`.
import * as v050 from './v0.5.0-surface.mjs';

export const { storageKeys, errors, fieldOptions, operators, fieldTypes } = v050;

// `collections::delete_preview`, `collections::upload_limits` and `access::documents_report`
// in crates/tachyon-api/src/lib.rs, and `access::users_report` in
// crates/tachyon-api/src/auth/routes.rs.
export const routes = [
  ...v050.routes,
  'POST /api/admin/collections/{slug}/delete-preview',
  'GET /api/admin/uploads',
  'GET /api/{collection}/access',
  'GET /api/users/access',
];

// `JobsSettings::schema_inline_rows` in crates/tachyon/src/config.rs.
export const configKeys = [...v050.configKeys, 'jobs.schema_inline_rows'];

// What the live preview packages export at runtime, by package: each name's
// `export function` or `export class` in packages/*/src/index.ts. Types are left out; the
// guide describes their fields under Options.
export const livePreview = {
  '@tachyoncms/live-preview': [
    'LivePreviewError',
    'isDocumentEvent',
    'isLivePreviewEvent',
    'mergeData',
    'originOf',
    'ready',
    'subscribe',
    'unsubscribe',
  ],
  '@tachyoncms/live-preview-react': ['RefreshRouteOnSave', 'useLivePreview'],
  '@tachyoncms/live-preview-vue': ['useLivePreview'],
};
