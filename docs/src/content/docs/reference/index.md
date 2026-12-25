---
title: Reference
description: Every endpoint, field type, filter operator, setting and error in TachyonCMS v0.6.0.
---

The reference lists everything TachyonCMS v0.7.0 offers, one subject per page, in tables you can scan. What v0.2.0 added, blocks and rich text, is marked as new in v0.2.0, what v0.3.0 added, drafts, versions, scheduling, the trash and uploads, as new in v0.3.0, what v0.4.0 added, live preview, share links, content as files and the rest, as new in v0.4.0, what v0.5.0 added for the admin, one document's access, `Tachyon-If-Updated-At` and `_status` among it, as new in v0.5.0, and what v0.6.0 added for building content types in the admin, `schemaVersion` checks, `holding` and the delete preview among it, as new in v0.6.0, and what v0.7.0 added for users, roles and your account in the admin, `holders`, `abilities`, `linkedFrom` and made labels among it, as new in v0.7.0. It describes; the [Docs](/) topic explains, and the [Tutorials](/tutorials) build something.

| Page | Covers |
|---|---|
| [HTTP API](/reference/http-api) | Every endpoint: who can call it, its parameters, body, response and errors, with a real example. [Drafts and history](/reference/http-api/drafts-and-history) and [Uploads](/reference/http-api/uploads) hold the ones v0.3.0 added, the preview and share link ones from v0.4.0, and one document's access from v0.5.0. |
| [Field types](/reference/field-types) | Every field type and option, the values each accepts, and the validation messages. |
| [Query parameters](/reference/query-parameters) | Every query parameter, which routes take it, its default and limits, and the error a bad value gets. |
| [Filters and sorting](/reference/filters) | Every `where` operator, which fields it works on, paths, sorting and limits. |
| [Configuration keys](/reference/config) | Every setting and `TACHYON_` environment variable, with types and defaults. |
| [Errors](/reference/errors) | The problem+json format, every status, and the common messages. |
| [Limits](/reference/limits) | Every fixed and configurable limit in one place, with the setting that changes it and the error past it. |
| [Glossary](/reference/glossary) | The words the docs use, a sentence or two each. |
| [Live preview packages](/reference/packages/live-preview) | Every export of the three npm packages for live preview: [`@tachyoncms/live-preview`](/reference/packages/live-preview), [`-react`](/reference/packages/live-preview-react) and [`-vue`](/reference/packages/live-preview-vue). |

Every example response on these pages came from a real TachyonCMS server: v0.1.0, or for what v0.2.0 added, the v0.2.0 code, or for what v0.3.0, v0.4.0, v0.5.0, v0.6.0 and v0.7.0 added, the code of that release. IDs and timestamps differ on yours, tokens are shortened to `tcs_…` and `tcy_…`, and trimmed responses say so.

The commands of the `tachyon` binary are in the [CLI reference](/cli).
