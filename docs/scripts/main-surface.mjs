// The public surface on TachyonCMS main, for the next release: v0.3.0's, plus a
// relationship's minRows, maxRows and filterOptions (tachyon-cms/tachyoncms#372), the
// [uploads] decode limits (#373), and live preview (#379, #381, #383). Copied by hand
// from the source as for v0.3.0-surface.mjs; re-check with `git show main:<file>`.
// Rename it after the release it becomes.
import * as v030 from './v0.3.0-surface.mjs';

export const { storageKeys, errors, fieldOptions, operators } = v030;

// The preview and live preview routes in crates/tachyon-api/src/lib.rs.
export const routes = [
  ...v030.routes,
  'POST /api/{collection}/{id}/preview',
  'POST /api/globals/{slug}/preview',
  'POST /api/{collection}/{id}/live-preview',
  'POST /api/globals/{slug}/live-preview',
];

// `UploadsSettings` and `Config::live_preview` in crates/tachyon/src/config.rs.
export const configKeys = [
  ...v030.configKeys,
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
