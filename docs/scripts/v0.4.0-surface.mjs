// The public surface of TachyonCMS v0.4.0: v0.3.0's, plus a relationship's minRows,
// maxRows and filterOptions (tachyon-cms/tachyoncms#372), the [uploads] decode limits
// (#373), live preview (#379, #381, #383), share links and their lists (#394, #395),
// allow_id_on_create (#404) and publish-batch (#427). Copied by hand from the source as
// for v0.3.0-surface.mjs; re-check with `git show v0.4.0:<file>`.
import * as v030 from './v0.3.0-surface.mjs';

export const { storageKeys, errors, fieldOptions, operators } = v030;

// The preview, live preview and share routes in crates/tachyon-api/src/lib.rs.
// The docs write lib.rs's `{share}` as `{shareId}`.
export const routes = [
  ...v030.routes,
  'POST /api/{collection}/{id}/preview',
  'POST /api/globals/{slug}/preview',
  'POST /api/{collection}/{id}/live-preview',
  'POST /api/globals/{slug}/live-preview',
  'POST /api/{collection}/{id}/share',
  'DELETE /api/{collection}/{id}/share',
  'DELETE /api/{collection}/{id}/share/{shareId}',
  'POST /api/globals/{slug}/share',
  'DELETE /api/globals/{slug}/share',
  'DELETE /api/globals/{slug}/share/{shareId}',
  'GET /api/{collection}/{id}/share',
  'GET /api/globals/{slug}/share',
  'GET /api/auth/shares',
  'DELETE /api/auth/shares',
  'DELETE /api/auth/shares/{shareId}',
  // `publish_batch` in crates/tachyon-api/src/versions.rs.
  'POST /api/publish-batch',
];

// `UploadsSettings` and `Config::live_preview` in crates/tachyon/src/config.rs.
export const configKeys = [
  ...v030.configKeys,
  // `Config::allow_id_on_create`.
  'allow_id_on_create',
  'uploads.decodes',
  'uploads.job_decodes',
  'live_preview.site_url',
  'live_preview.url',
  'live_preview.breakpoints',
  'live_preview.collections',
  'live_preview.globals',
];

// `FieldKind::Relationship` in crates/tachyon-core/src/schema.rs.
export const fieldTypes = {
  ...v030.fieldTypes,
  relationship: [...v030.fieldTypes.relationship, 'minRows', 'maxRows', 'filterOptions'],
};
