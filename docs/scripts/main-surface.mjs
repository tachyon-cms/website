// The public surface on TachyonCMS main, for the next release: v0.3.0's, plus a
// relationship's minRows, maxRows and filterOptions (tachyon-cms/tachyoncms#372) and the
// [uploads] decode limits (#373). Copied by hand from the source as for
// v0.3.0-surface.mjs; re-check with `git show main:<file>`. Rename it after the release
// it becomes.
import * as v030 from './v0.3.0-surface.mjs';

export const { routes, storageKeys, errors, fieldOptions, operators } = v030;

// `UploadsSettings` in crates/tachyon/src/config.rs.
export const configKeys = [...v030.configKeys, 'uploads.decodes', 'uploads.job_decodes'];

// `FieldKind::Relationship` in crates/tachyon-core/src/schema.rs.
export const fieldTypes = {
  ...v030.fieldTypes,
  relationship: [...v030.fieldTypes.relationship, 'minRows', 'maxRows', 'filterOptions'],
};
