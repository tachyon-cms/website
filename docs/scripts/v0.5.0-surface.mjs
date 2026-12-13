// The public surface of TachyonCMS v0.5.0: v0.4.0's, plus one document's and one global's
// access (tachyon-cms/tachyoncms#439). The admin's own routes, `/` and `/admin/`, aren't
// under /api and aren't listed. No settings, field options, operators or error titles
// changed. Copied by hand from the source as for v0.4.0-surface.mjs; re-check with
// `git show v0.5.0:crates/tachyon-api/src/lib.rs`.
import * as v040 from './v0.4.0-surface.mjs';

export const { storageKeys, errors, fieldOptions, operators, configKeys, fieldTypes } = v040;

// `access::document_report` and `access::global_report` in crates/tachyon-api/src/lib.rs.
export const routes = [
  ...v040.routes,
  'GET /api/{collection}/{id}/access',
  'GET /api/globals/{slug}/access',
];
