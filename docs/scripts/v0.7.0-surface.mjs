// The public surface of TachyonCMS v0.7.0: v0.6.0's, unchanged. v0.7.0 added no routes,
// settings, field types, options, operators, error titles or live preview exports; its API
// changes are in answers and parameters (`holders`, `abilities`, the `current_password`,
// `email_taken` and `linked` codes, `linkedFrom`, `indexesPending`, made `labels`), which
// the pages describe. Re-check with `git diff v0.6.0 v0.7.0 -- crates/tachyon-api/src`.
export * from './v0.6.0-surface.mjs';
