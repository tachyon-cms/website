// The public surface of TachyonCMS v0.7.0: v0.6.0's and one setting, `[uploads]
// allow_skip_safe_fetch`. v0.7.0 added no routes, field types, options, operators, error
// titles or live preview exports; its API changes are in answers and parameters
// (`holders`, `abilities`, the `current_password`, `email_taken` and `linked` codes,
// `linkedFrom`, `indexesPending`, made `labels`), which the pages describe. Re-check with `git diff v0.6.0 v0.7.0 -- crates/tachyon-api/src`.
import { configKeys as v060Keys } from './v0.6.0-surface.mjs';

export { errors, fieldOptions, fieldTypes, livePreview, operators, routes, storageKeys } from './v0.6.0-surface.mjs';
export const configKeys = [...v060Keys, 'uploads.allow_skip_safe_fetch'];
