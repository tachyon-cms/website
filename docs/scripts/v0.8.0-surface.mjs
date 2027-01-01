// The public surface of TachyonCMS v0.8.0 as these docs cover it: v0.6.0's, plus the
// document lock routes, the list of a collection's locks and one trashed document by id,
// and the 423 a write with `Tachyon-If-Not-Locked` gets. v0.7.0's surface lands with its own
// docs; when it does, build this file on v0.7.0-surface.mjs instead. Copied by hand from
// crates/tachyon-api/src/lib.rs and src/error.rs; re-check with
// `git show v0.8.0:crates/tachyon-api/src/lib.rs`.
import * as v060 from './v0.6.0-surface.mjs';

export const { storageKeys, fieldOptions, operators, fieldTypes, livePreview } = v060;

// v0.7.0's one new key: `[uploads] allow_skip_safe_fetch` in crates/tachyon/src/config.rs.
export const configKeys = [...v060.configKeys, 'uploads.allow_skip_safe_fetch'];

// `locks::take|get|release`, `locks::take_global|get_global|release_global`, `locks::list`
// and `trash::get_one`.
export const routes = [
  ...v060.routes,
  'POST /api/{collection}/{id}/lock',
  'GET /api/{collection}/{id}/lock',
  'DELETE /api/{collection}/{id}/lock',
  'POST /api/globals/{slug}/lock',
  'GET /api/globals/{slug}/lock',
  'DELETE /api/globals/{slug}/lock',
  'GET /api/{collection}/locks',
  'GET /api/{collection}/trash/{id}',
];

// `ApiError::Lock` answers `StatusCode::LOCKED` with the title "Locked".
export const errors = [...v060.errors, [423, 'Locked']];
