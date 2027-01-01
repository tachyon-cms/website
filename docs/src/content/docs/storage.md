---
title: Storage
description: "Where uploaded files go: local disk, S3, Cloudflare R2, Azure or Google Cloud Storage, with signed downloads, client uploads and bucket rules. New in v0.3.0."
---

Files from [upload collections](/uploads) go to a storage you name in `tachyon.toml`. Out of the box that's a folder on the server, `./uploads`. Point a collection at a bucket instead and nothing else about it changes: the same requests, the same documents, the same file route.

Uploads and storage arrived in v0.3.0. v0.2.0 stops on an `[uploads]` or `[storage]` section as an unknown key.

## A complete setup

This keeps most files on local disk and sends a collection's files to a Cloudflare R2 bucket that browsers reach at `media.tachyoncms.com`:

```toml
[uploads]
max_file_size = "25MB"        # the default filesizeLimit
max_pixels = 50_000_000       # decode cap
temp_dir = "/var/tmp/tachyon" # streaming spool

[storage.default]
adapter = "local"
root = "./uploads"

[storage.r2]
adapter = "s3"
bucket = "tachyon-media"
endpoint = "https://<account>.r2.cloudflarestorage.com"
public_url = "https://media.tachyoncms.com"
client_uploads = true
signed_downloads = false
```

Put your R2 account ID in place of `<account>`; the server won't start with the placeholder, `storage.r2.endpoint: isn't a URL; give a full address, like https://host:port`. The bucket's keys go in the environment, never in this file:

```sh
export TACHYON_STORAGE__R2__ACCESS_KEY_ID=…
export TACHYON_STORAGE__R2__SECRET_ACCESS_KEY=…
```

A collection picks its storage with `upload.storage`:

```json
{"slug": "covers", "upload": {"storage": "r2", "mimeTypes": ["image/*"]}, "fields": [{"name": "alt", "type": "text"}]}
```

Without it, a collection uses `default`. Naming a storage the server doesn't have is a `422` when you save the schema: ``no storage named `nope` is configured; this server has cdn, default, r2``.

## `[uploads]`

| Setting | Default | Does |
|---|---|---|
| `max_file_size` | `"25MB"` | The largest file a collection takes when it sets no `filesizeLimit`. `MB` is 1,000,000 bytes and `MiB` 1,048,576; `B`, `KB`, `GB`, `KiB` and `GiB` work too, and so does a plain number of bytes. |
| `max_pixels` | `50000000` | The most pixels an image may decode to, every frame of an animation counted. A collection can set a lower cap, never a higher one. |
| `temp_dir` | `"/var/tmp/tachyon"` | Where uploads wait while they're checked, and where size jobs work. Created if it's missing, readable by the server's user alone; it must be the server's own, and nobody else may write to it. What a crash leaves there is deleted at the next start. |
| `timeout` | `"10m"` | How long an upload request may take, instead of the 30 seconds other requests get. Under an hour. |
| `decodes` | `2` | New in v0.4.0. How many images decode at once, 1 to 64. |
| `job_decodes` | `1` | New in v0.4.0. Of those, the most that size jobs take. |
| `allow_skip_safe_fetch` | `false` | Lets a collection's `skipSafeFetch` turn off the private-address check on [URL pastes](/uploads#paste-from-a-url). Off, it's ignored. For development only. |

Each one has a variable too: `TACHYON_UPLOADS__MAX_FILE_SIZE`, `TACHYON_UPLOADS__MAX_PIXELS`, `TACHYON_UPLOADS__TEMP_DIR` and `TACHYON_UPLOADS__TIMEOUT`, `TACHYON_UPLOADS__DECODES`, `TACHYON_UPLOADS__JOB_DECODES` and `TACHYON_UPLOADS__ALLOW_SKIP_SAFE_FETCH`.

Give `temp_dir` room. An upload sits there whole while it's checked, and a size job keeps about three temporary files per size while it runs, so a few workers making five sizes of large photos at once can hold a fair amount.

Keep `temp_dir` private. Every upload sits there before it's checked, so another user who could write to it could read or swap a file on its way in. The server makes a missing directory with mode `0700`, and won't start with one that's a symbolic link, that group or others can write to, or that belongs to another user:

```text
Error: uploads.temp_dir: /var/tmp/tachyon can be written by other users; run `chmod go-w /var/tmp/tachyon` or set temp_dir to a private directory
```

If the server is killed mid-upload, its temporary files stay behind. The next start deletes the ones it made (their names start `.tachyon-spool-`) that haven't been written for `timeout` plus an hour, which no live upload on the same machine can be. Anything else in the directory is left alone.

The timeout has to stay under an hour because an upload that hasn't finished by then is taken for abandoned and cleaned up:

```text
Error: uploads.timeout is 1h; it has to be under 60 min, after which an unfinished upload is cleaned up
```

### How many images decode at once

New in v0.4.0. Each decode can hold a whole `max_pixels` image in memory, so the server limits how many run at once and the rest wait their turn. Two by default, which is what v0.3.0 always used. A big machine can raise `decodes`; a small shared one can drop it to 1. At the default `max_pixels` of 50 million, 64 decodes can hold about 12.8 GB, which is why 64 is the most.

Background [size jobs](/uploads#sizes) take at most `job_decodes` of them, one by default, so uploads always keep one of their own. That's why `job_decodes` has to be below `decodes`, unless `decodes` is 1, when uploads and jobs take turns:

```toml
[uploads]
decodes = 8
job_decodes = 3
```

Out of range stops the server:

```text
Error: uploads.job_decodes is 8; with decodes = 8 it has to be 1 to 7, so uploads keep a decode of their own
```

The limits are per server process.

## `[storage.<name>]`

Each `[storage.<name>]` section is one storage. A name is lowercase letters and digits with single underscores between them, such as `r2` or `public_files`, because its variables are named after it. `default` is `adapter = "local"` with `root = "./uploads"` unless you set it.

| Setting | For | Does |
|---|---|---|
| `adapter` | all | `local`, `s3`, `azure` or `gcs`. Required. |
| `root` | `local` | The folder files go in. Required. Created if it's missing. |
| `bucket` | `s3`, `gcs` | The bucket. Required. |
| `container`, `account` | `azure` | The blob container and its storage account. Both required. |
| `endpoint` | `s3`, `azure`, `gcs` | Another address for the service: R2's, MinIO's, an emulator's. |
| `region` | `s3` | The bucket's region. |
| `prefix` | buckets | Put before every key, so several servers or apps can share a bucket. |
| `public_url` | buckets | Where browsers reach the bucket, a full `http` or `https` address. See [Public buckets](#public-buckets). |
| `client_uploads` | buckets | Lets clients put files in the bucket themselves. See [Client uploads](#client-uploads). Default `false`. |
| `signed_downloads` | buckets | Serves files through short-lived signed links. See [Signed downloads](#signed-downloads). Default `false`. |
| `sign_with_identity` | `azure`, `gcs` | Signs links with the machine's own identity instead of a key. Default `false`. |

The settings take variables like the rest, such as `TACHYON_STORAGE__R2__BUCKET` for `bucket` under `[storage.r2]`. An unknown setting stops the server and lists the ones there are.

### Credentials come from the environment

Keys, tokens and key files are never settings. Schemas get exported and reviewed, config files get committed, and a secret in either ends up somewhere it shouldn't. So each storage reads its credentials from its own variables, named after the storage, and only from there:

| Adapter | Variables |
|---|---|
| `s3` | `TACHYON_STORAGE__<NAME>__ACCESS_KEY_ID`, `…__SECRET_ACCESS_KEY`, and `…__SESSION_TOKEN` for temporary keys |
| `azure` | `TACHYON_STORAGE__<NAME>__ACCESS_KEY` (the account key) or `…__SAS_TOKEN` |
| `gcs` | `TACHYON_STORAGE__<NAME>__SERVICE_ACCOUNT_PATH`, the path to a service account key file |

`<NAME>` is the storage's name in capitals: `[storage.r2]` reads `TACHYON_STORAGE__R2__ACCESS_KEY_ID`. A credential written in the file stops the server and names the variable to use:

```text
Error: storage.r2.secret_access_key can't be in the config file; set TACHYON_STORAGE__R2__SECRET_ACCESS_KEY in the environment instead
```

### Local disk

```toml
[storage.default]
adapter = "local"
root = "/srv/tachyon/uploads"
```

Files go under `root`, as `{collection}/{id}/{filename}` (with a collection's `staticDir` in front, if it has one). Every key is made by the server and checked before use, so nothing a request sends can name a path outside `root`. Back `root` up with the database: a document whose file is missing from disk is served as a `404`.

### S3, Cloudflare R2, MinIO and other S3-compatible stores

```toml
[storage.r2]
adapter = "s3"
bucket = "tachyon-media"
endpoint = "https://<account>.r2.cloudflarestorage.com"
region = "auto"
prefix = "cms"
```

For AWS itself, leave out `endpoint` and set `region`. With no keys in the environment, the server uses the machine's instance role. A bucket with an `endpoint`, such as R2 or MinIO, needs both keys, or the server won't start:

```text
Error: storage.r2: set TACHYON_STORAGE__R2__ACCESS_KEY_ID and TACHYON_STORAGE__R2__SECRET_ACCESS_KEY in the environment; a bucket with an endpoint needs its keys
```

### Azure Blob Storage

```toml
[storage.azure]
adapter = "azure"
account = "mystorageaccount"
container = "media"
```

`account` is 3 to 24 lowercase letters and digits. Set the account key in `TACHYON_STORAGE__AZURE__ACCESS_KEY`, or a SAS token in `TACHYON_STORAGE__AZURE__SAS_TOKEN`. With neither, the server uses its own identity: a managed identity (a user-assigned one is picked by `AZURE_CLIENT_ID`), or workload identity when `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_FEDERATED_TOKEN_FILE` are set, as AKS sets them. A service principal with a client secret isn't supported, since its secret would have to come from somewhere other than these variables.

Signed links, for client uploads and signed downloads, need the account key, or the server's identity with `sign_with_identity = true`, a role that can generate a user delegation key (such as Storage Blob Delegator), and links of 2 hours at most. The server signs one link when it starts, to check. For Azurite, set `endpoint` to the account's URL, like `http://127.0.0.1:10000/devstoreaccount1`. A custom domain can't sign.

### Google Cloud Storage

```toml
[storage.gcs]
adapter = "gcs"
bucket = "media"
```

Point `TACHYON_STORAGE__GCS__SERVICE_ACCOUNT_PATH` at a service account key file. Without one, the server uses its own Google credentials: the gcloud application-default file, then the metadata server. Signed links need the key file, or those credentials with `sign_with_identity = true` and `iam.serviceAccounts.signBlob` (the Service Account Token Creator role has it); the server signs one link at startup to check. For fake-gcs-server, set `endpoint`, like `http://127.0.0.1:4443`. A key file's own `gcs_base_url` has to match `endpoint`.

### Not here yet

Vercel Blob and Uploadthing have no storage of their own. They'll arrive as plugins.

## Public buckets

Set `public_url` to where browsers reach the bucket, and the files of a collection anyone may read get URLs straight to it:

```toml
[storage.cdn]
adapter = "s3"
bucket = "tachyon-media"
endpoint = "https://<account>.r2.cloudflarestorage.com"
region = "auto"
prefix = "site"
public_url = "https://media.example.com"
```

```json
{
  "filename": "launch.webp",
  "mimeType": "image/webp",
  "url": "https://media.example.com/site/covers/01a1e0c3-686a-71b0-ad8f-24b6315ab7c9/launch.webp",
  …
}
```

The URL is `public_url` followed by the object's key, `prefix` included. Only collections that pass every check in [Straight from the bucket](/uploads#straight-from-the-bucket) get these URLs: signed-out readers see every document, no field rule hides `filename` or `sizes`, there are no drafts and downloads aren't signed. Every other collection's `url` stays on the file route, which checks access on each request. The bucket itself must not list or serve anything else publicly; TachyonCMS can't police what a bucket hands out.

Put the bucket on a host of its own. Files served from it skip the file route, and with it the `sandbox` header an SVG or HTML file gets, so on the CMS's own host such a file could run beside the CMS. The server won't start with a bucket `public_url` on the host of the top-level `public_url` (or, without one, `localhost`), on any port, or on a host under it: for `https://cms.example.com`, that refuses `https://cms.example.com:8443` and `https://files.cms.example.com`. Cookies aren't kept apart by port, and a host under the CMS's counts as the same site. A sibling such as `https://files.example.com` is fine.

As a second guard, every file the file route would sandbox, SVG, HTML, XML and other text, is stored with `content-disposition: attachment`, so the bucket hands it over as a download. An `<img>` ignores that, so an SVG in a page still shows. Before v0.8.0 a cleaned SVG was stored to show inline; v0.8.0 stores those already in a bucket again, in the background, as [Upgrading](/upgrading#svgs-on-a-bucket-are-stored-again) describes.

If you serve a local storage's folder yourself at its `public_url`, with nginx or similar, TachyonCMS can't set that server's headers. Have it send `Content-Disposition: attachment` for `.svg`, `.html` and `.xml`.

A bucket also can't take anything back:

- **Objects stay until cleanup.** Trash a document or replace its file and the route stops serving it straight away, but the object is still at its bucket URL until nothing holds it, not the trash and not an old version, and cleanup has run. Changing a rule so a collection goes back to the file route doesn't move what's already there.
- **Field rules hide fields, not objects.** A rule on `sizes` hides the entries from whoever can't read them, but the objects are still in the bucket, and anyone who has a key can fetch them.

For anything that must stop being public the moment you say so, use a storage without `public_url`.

## Signed downloads

A bucket can serve private files without opening itself to the world. With `signed_downloads`, the file route checks the caller's access as usual and then answers with a `302` to a signed link that works for a short while:

```toml
signed_downloads = true
```

```sh
curl -i localhost:3000/api/downloads/file/price-list.pdf \
  -H "authorization: Bearer $TOKEN"
```

```text
HTTP/1.1 302 Found
cache-control: private, no-store
location: http://127.0.0.1:9000/tachyon-media/downloads/01a1e0c2-6b1a-712d-997a-bf986d598d72/price-list.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=…&X-Amz-Date=20261115T195007Z&X-Amz-Expires=7200&X-Amz-SignedHeaders=host&X-Amz-Signature=…
…
```

The same request signed out is a `401`, and a caller who can't read the document gets a `404`, before any link is made. `true` signs every file for 2 hours. To sign only some types, or for another length of time:

```toml
signed_downloads = { mime_types = ["application/pdf"], expires_in = "30m" }
```

A link lasts 7 days at most, 2 hours when it's signed with Azure or Google identity. SVG, HTML, XML and other text files are never redirected: the bucket's answer would carry no sandbox header, so the server streams them itself.

## Client uploads

A 2 GB video doesn't need to pass through your CMS server on its way to the bucket. With `client_uploads = true`, a client asks for a signed upload URL, puts the file straight into the bucket, and then creates the document. This works only on buckets; on local storage it's a `400`, ``storage `default` doesn't take files straight from clients; send the file to /api/media``.

First, ask for instructions, saying what you'll send. It takes the collection's `create` right:

```sh
curl -X POST localhost:3000/api/downloads/upload-instructions \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"filename": "brochure.pdf", "mimeType": "application/pdf", "filesize": 45}'
```

```json
{
  "file": {
    "filename": "brochure.pdf",
    "filesize": 45,
    "mimeType": "application/pdf"
  },
  "request": {
    "headers": {
      "content-disposition": "attachment",
      "content-type": "application/pdf"
    },
    "method": "PUT",
    "url": "http://127.0.0.1:9000/tachyon-media/_staging/9b50b55e-7123-4157-aae2-48fad77069f1?X-Amz-Algorithm=AWS4-HMAC-SHA256&…&X-Amz-Expires=900&X-Amz-SignedHeaders=content-disposition%3Bcontent-length%3Bcontent-type%3Bhost&X-Amz-Signature=…"
  },
  "type": "http"
}
```

`POST /api/upload-instructions` with `"collectionSlug": "downloads"` in the body does the same.

Then put the bytes at `request.url`, with `request.method` and every header in `request.headers`, within 15 minutes:

```sh
curl -X PUT "$UPLOAD_URL" \
  -H 'content-disposition: attachment' \
  -H 'content-type: application/pdf' \
  --data-binary @brochure.pdf
```

Send them all, exactly as given. They're part of the signature, so a `PUT` that leaves one out is refused by the bucket. Which ones you get depends on the storage:

| Adapter | Headers |
|---|---|
| `s3` | `content-type` and `content-disposition: attachment`. The URL also signs the exact length, which your HTTP client sends as `Content-Length`. |
| `gcs` | `content-type`, `content-disposition: attachment`, and `x-goog-content-length-range: 0,<filesize>`, which holds the upload to the size you asked for |
| `azure` | `content-type` and `x-ms-blob-type: BlockBlob`. Azure signs no headers, so the server's checks after the upload do the work. |

`content-disposition: attachment` means a public bucket hands back what a client put as a download, never as a page. Build your client from `request.headers` rather than a fixed list, so it keeps working when the list changes.

Last, create the document, with `file` set to the instructions' `file` object:

```sh
curl -X POST localhost:3000/api/downloads \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Brochure", "file": {"filename": "brochure.pdf", "filesize": 45, "mimeType": "application/pdf"}}'
```

```json
{"blurhash":null,"createdAt":"2026-11-15T19:50:19.386704Z","filename":"brochure.pdf","filesize":45,"focalX":50,"focalY":50,"height":null,"id":"01a1e0c2-b5fd-747c-83dd-807109d3ad8e","mimeType":"application/pdf","sizes":{},"status":"published","thumbnailURL":null,"title":"Brochure","updatedAt":"2026-11-15T19:50:19.386704Z","url":"http://localhost:3000/api/downloads/file/brochure.pdf","width":null}
```

To replace a document's file the same way, add its `id` to the instructions request, which then takes the `update` right, and send the `file` object in a `PATCH` to the document.

Before the document is saved, the server reads the object back, checks its size and type exactly as it checks an upload, and processes it. An object that fails is deleted, and the create gets the same refusal an upload would.

A few things to know:

- **The create's answer is the truth.** The instructions name the file as it would be stored if nothing changed, but the name is settled when you create the document. A collection whose `formatOptions` converts files gets a new extension, and a name taken in the meantime gets a `-1`. Instructions for `launch.jpg`, in a collection that stores WebP and already has a `launch.webp`, end up as `launch-1.webp`. Read `filename` and `url` from the create's response.
- **On S3, the size is part of the signed URL.** The server signs the URL with the exact `filesize` you asked for, so the bucket refuses a body of any other length with a `403` (`SignatureDoesNotMatch`) before it stores a byte. Send exactly that many. Most HTTP clients set `Content-Length` for you; a client that streams a body of unknown length can't use the URL. If the server has no credentials to sign with, it refuses to make instructions rather than hand out a URL with no size in it. Google Cloud Storage holds the upload to the size given, through `x-goog-content-length-range`.
- **On Azure, the size is checked when you create the document.** A SAS URL can't carry a size, so a client can put more bytes than it said, and they sit in `_staging/` until then. The create reads the object back and, if it's bigger than the collection allows, deletes it and answers `413`. Every storage does that check, so on S3 and Google Cloud Storage it's a second line.
- **Unused uploads are swept.** An object nobody creates a document for is deleted about 16 minutes after its instructions were issued. Anything else left in the staging folder goes within a couple of hours, by a sweep that runs every hour.
- **Each person has at most 100 uploads waiting** in each collection, whatever became of them, while their URLs still work. Past that it's a `429` with `Retry-After`: `100 uploads wait for you to use them here; use or let some expire first`.

## Bucket rules to set

Two lifecycle rules keep a bucket tidy even when something goes wrong. Set them on every bucket TachyonCMS writes to, under its `prefix` if it has one:

- **Delete objects under `_staging/` a day after they're written.** That's where client uploads land before they're checked. The server sweeps it, and the rule is the backstop for a server that's down. If the bucket keeps versions (blob versioning on Azure, versioning on S3), have the rule delete old versions under `_staging/` too, or every swept upload leaves one behind.
- **Abort incomplete multipart uploads after a day.** Large files go up in parts. If a part-way upload fails at the last step, its parts can stay in the bucket, unseen and billed, until a rule removes them.

On S3, both fit in one lifecycle configuration:

```json
{"Rules": [
  {"ID": "tachyon-staging", "Status": "Enabled", "Filter": {"Prefix": "_staging/"}, "Expiration": {"Days": 1}},
  {"ID": "abort-multipart", "Status": "Enabled", "Filter": {}, "AbortIncompleteMultipartUpload": {"DaysAfterInitiation": 1}}
]}
```

R2, Azure and Google Cloud Storage have the same rules under their own names.

## When the server won't start

The `[uploads]` and `[storage]` settings are checked when `tachyon serve` starts, and by `tachyon schema diff` and `apply`. `tachyon migrate` and `schema export` don't need storage, so they don't check it.

| Cause | Message |
|---|---|
| A credential in the file | `Error: storage.r2.secret_access_key can't be in the config file; set TACHYON_STORAGE__R2__SECRET_ACCESS_KEY in the environment instead` |
| A size it can't read | ``Error: uploads.max_file_size: `25 megs` isn't a size; use a number and B, KB, MB, GB, KiB, MiB or GiB, like 25MB`` |
| A timeout of an hour or more | `Error: uploads.timeout is 1h; it has to be under 60 min, after which an unfinished upload is cleaned up` |
| `decodes` outside 1 to 64 | `Error: uploads.decodes is 65; it has to be 1 to 64` |
| `job_decodes` that leaves uploads no decode of their own | `Error: uploads.job_decodes is 2; with decodes = 2 it has to be 1, so uploads keep a decode of their own` |
| A `temp_dir` it can't write to | `Error: uploads.temp_dir: can't write to /proc/nope: Read-only file system (os error 30)` |
| A `temp_dir` that's a symbolic link | `Error: uploads.temp_dir: /var/tmp/tachyon is a symbolic link; set temp_dir to the directory itself` |
| A `temp_dir` others can write to | ``Error: uploads.temp_dir: /var/tmp/tachyon can be written by other users; run `chmod go-w /var/tmp/tachyon` or set temp_dir to a private directory`` |
| A `temp_dir` of another user's | `Error: uploads.temp_dir: /var/tmp/tachyon belongs to another user; make it the server's own, or set temp_dir to a directory that is` |
| A storage name it can't use | `Error: storage.R2: a storage name is lowercase letters and digits, with single _ between them` |
| An adapter that doesn't exist | ``Error: storage.r2.adapter: `ftp` isn't one; use local, s3, azure or gcs`` |
| A missing setting | ``Error: storage.r2.bucket is required for adapter `s3` `` |
| A `public_url` that isn't a web address | `Error: storage.r2.public_url must be a full web address, like https://files.example.com` |
| A `public_url` on the CMS's own host, on any port, or a host under it | `Error: storage.r2.public_url is on the CMS's own host (public_url) or under it, where an uploaded SVG or HTML file would run beside the CMS on any port; serve the bucket from another host, like https://files.example.com` |
| Two storages in one place (same adapter, bucket or root, and prefix) | `Error: storage.a and storage.b are the same place (adapter, bucket or root, and prefix), so each would sweep the other's _staging/; give one its own prefix` |
| A bucket with an endpoint and no keys | `Error: storage.r2: set TACHYON_STORAGE__R2__ACCESS_KEY_ID and TACHYON_STORAGE__R2__SECRET_ACCESS_KEY in the environment; a bucket with an endpoint needs its keys` |

An unknown key under `[uploads]` or a `[storage.<name>]`, such as `max_size`, stops every command, `migrate` included:

```text
Error: unknown field: found `max_size`, expected `one of `max_file_size`, `max_pixels`, `temp_dir`, `timeout`` for key "default.uploads.max_size" in c.toml TOML file
```
