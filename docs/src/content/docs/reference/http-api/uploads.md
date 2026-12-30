---
title: Uploads API
description: The file route and the client-upload endpoints in TachyonCMS, and what upload collections add to document writes. New in v0.3.0.
sidebar:
  label: Uploads
---

Part of the [HTTP API](/reference/http-api) reference. [Requests and responses](/reference/http-api#requests-and-responses) covers what every endpoint shares, and [Who can call what](/reference/http-api#who-can-call-what) explains the **Who** rows.

:::note[New in v0.3.0]
Every endpoint on this page arrived in v0.3.0. v0.2.0 answers them with a `404`.
:::

The guides explain the ideas: [Uploads and the media library](/uploads) and [Storage](/storage).

## Writing documents with files

An [upload collection](/uploads) takes its creates and updates at the usual [`POST /api/{collection}`](/reference/http-api/documents#post-apicollection) and [`PATCH /api/{collection}/{id}`](/reference/http-api/documents#patch-apicollectionid), with these additions:

| | |
|---|---|
| Body | `multipart/form-data` with the file under `file` and the other fields as JSON under `_data`; or JSON, where `file` may be `{"url": "https://…"}` to paste from a URL, or the `file` object from [upload instructions](#post-apicollectionupload-instructions). A `PATCH` may send `uploadEdits` to crop or move the focal point. |
| Query | `wait=true` waits for the image sizes, up to the request's time limit less a second. |
| Limits | The file: the collection's `filesizeLimit`, else `[uploads] max_file_size`. A part's headers: 16 KiB. Time: `[uploads] timeout`, 10 minutes by default. |
| Errors | `400` a part other than `file` and `_data`, or a `_data` that isn't JSON; `409` the file changed during an `uploadEdits` crop; `413` over the size limit; `415` a type the collection doesn't take, or an executable or script; `422` a key that names no field, checked before the file's type, so never a `415` for it; no file on a create, over the pixel cap, a file that can't be read, a server-set field with a new value, a bad crop, or a URL that can't be pasted |

## Files

### `GET /api/{collection}/file/{filename}`

Serves a file, a size or a size's other format, after the document's read rule and field rules. `HEAD` answers too.

| | |
|---|---|
| Who | Anyone who may read the document that holds the file, and its `filename` (or the `sizes` entry for a size) |
| Query | `draft=true` prefers the draft's file, for someone who may read it, and is a `400` where the collection has no drafts. `id=<document id>` picks a document when `filenameCompoundIndex` lets several share a name. |
| Headers | Takes `Range` (one range), `If-None-Match`, `If-Modified-Since` and `If-Range`. |
| Returns | `200` and the bytes, `206` for a range, `304` when the cached copy is current. A storage with `signed_downloads` answers `302` with a signed link instead, except for SVG, HTML, XML and other text. |
| Errors | `400` an unknown query parameter, or `draft=true` without drafts; `401` signed out where reading needs a sign-in; `404` no such file, or one you can't read; `416` a range past the end |

```sh
curl -I localhost:3000/api/media/file/harbour.jpg
```

The response carries `etag`, `cache-control` (`public, no-cache` for a file anyone may read, otherwise `private, no-store`), `content-disposition` with the filename (`inline`, or `attachment` for HTML, XML, SVG and anything else that would open as a page), `x-content-type-options: nosniff`, and `last-modified` for an original. Any file that isn't a raster image, audio, video or PDF, and any `+xml` type, gets `content-security-policy: sandbox`. See [Read a file](/uploads#read-a-file).

## Client uploads

### `POST /api/{collection}/upload-instructions`

Signs a URL for a client to put a file straight into the collection's bucket.

| | |
|---|---|
| Who | The collection's `create` right; with `id`, `update` on that document |
| Body | `{"filename", "mimeType", "filesize"}`, and `id` to replace a document's file |
| Returns | `200` and `{"type": "http", "request": {"url", "method": "PUT", "headers"}, "file": {"filename", "mimeType", "filesize"}}`. The URL works for 15 minutes. |
| Errors | `400` the collection's storage doesn't take client uploads, or a bad body; `401`; `403`; `404`; `413` `filesize` over the collection's limit (and, later, from the create, an object that turns out bigger than that); `415` a type the collection doesn't take, or an executable or script; `429` 100 uploads already wait for you in this collection, with `Retry-After` |

```sh
curl -X POST localhost:3000/api/downloads/upload-instructions \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"filename": "brochure.pdf", "mimeType": "application/pdf", "filesize": 45}'
```

Put the bytes at `request.url` with `request.method` and every one of `request.headers`, which are signed, so a `PUT` missing one is refused. On S3 the exact `filesize` is signed too: a body of any other length is a `403` from the bucket. Then create or update the document with `file` set to the returned `file` object. See [Client uploads](/storage#client-uploads).

### `POST /api/upload-instructions`

The same, with the collection named in the body as `collectionSlug`.

| | |
|---|---|
| Who | As above |
| Body | `{"collectionSlug", "filename", "mimeType", "filesize"}`, and `id` to replace a document's file |
| Returns | As above |
| Errors | As above |
