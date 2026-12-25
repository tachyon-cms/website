---
title: "See the draft on your own site before anyone else does."
summary: "Since v0.4.0 the server gives your site a link and a short-lived token for one draft, merges changes nobody has saved yet without saving them, and mints share links for someone with no account. The admin's preview pane, which will pass those tokens to your site for you, hasn't shipped yet."
description: "Show a draft on your own site, merge unsaved changes without saving them, and send a share link to someone with no account. The server side, since v0.4.0."
status: today
sources:
  - README.md#what-works-today
  - README.md#live-preview
  - README.md#share-links
  - packages/live-preview/README.md
  - https://docs.tachyoncms.com/live-preview
  - https://docs.tachyoncms.com/guides/preview-drafts
  - https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.4.0
---

## It looked fine in the editor

Then it went live. The headline that sat on one line in the form wraps to three on a phone, and the cover photo crops somebody's head off. You can't catch that in a form, because your readers never see the form. They see your site, with its fonts and its templates. So that's where a draft gets checked.

Start by telling the server where a document lives. `site_url` goes in the server's config, and each collection gets paths with placeholders, filled in from the draft's own fields:

```json
"admin": {
  "preview": {
    "url": "/preview/{collection}/{id}",
    "shareUrl": "/blog/{slug}?id={id}#token={token}"
  },
  "livePreview": {
    "url": "/blog/{slug}",
    "breakpoints": [{"name": "mobile", "label": "Mobile", "width": 375, "height": 667}]
  }
}
```

Because the paths never hold an address, one schema works in development, staging and production. A template the server can't fill safely, such as one with a `..` in it, is refused when you save the schema, with a message naming it.

## Ask, and the link comes back filled in

Step 1 in the figure above. Someone signed in asks the preview route, and the answer holds your page's address for this draft and a `tcp_` token that reaches this one document and nothing else. A live preview token lasts ten minutes. Ask with `{"previewToken": true}` and you get a read token instead, which lets your site's server read this one draft for five minutes. Every other route, list or document is a `404` to it, so a token can't even tell you which routes exist.

Previews are for people, so an API key gets a `403` here. For a site whose server reads drafts on its own, there's a `posts:read:drafts` key, which reads them and can't change a thing.

## Changes nobody has saved yet

What makes it live is step 2. Your page sends the form's unsaved values to the live preview route with that token, and gets back the document as it would read after a save, links filled in and read rules applied. Then it throws the result away. No draft, no version, no job. The stored draft still says what it said.

Half-typed forms are the normal case, so a field the server can't take is dropped and the rest still merge: a number typed as `"2"`, a link to a document you can't read, a field you aren't allowed to change. One bad field never costs you the others.

Your page calls this from the browser, so these two routes, and only these, answer CORS for your `site_url` and nobody else. There are packages for that half, on npm at 0.1.0, for React, Vue or a page with no framework:

```tsx
"use client";
import { useLivePreview } from "@tachyoncms/live-preview-react";

export function Post({ post }: { post: { id: string; title: string } }) {
  const { data, isLoading } = useLivePreview({
    serverURL: "https://cms.example.com",
    initialData: post,
    depth: 1,
  });
  return <h1>{data.title}</h1>;
}
```

They keep the token in memory, send it as a header and never in a URL, wait a tenth of a second between changes, and ignore any message that doesn't come from your server's origin and from the window that frames or opened your page.

## Which part isn't there yet

The admin's preview pane. It's the piece that opens your page beside the editor and hands it the token and each change by `postMessage`, the amber step in the figure. It hasn't shipped ([#285](https://github.com/tachyon-cms/tachyoncms/issues/285)). Until it does, nothing in the admin calls these routes, and a page using the packages renders what you gave it and nothing more. The routes themselves work today, with a token you ask for yourself.

## A link for someone with no account

Step 3. Some of the people who need to see a draft will never sign in: the client signing off a landing page, the freelancer checking their piece before it runs. A share link shows them that one draft, for 60 seconds up to seven days. Fifteen minutes, if you don't say.

It shows the draft as it is now, not a copy from when you made the link, so they see every save you make after sending it. Put the token after a `#`, as the `shareUrl` above does. A browser never sends that part to a server, so it stays out of your access logs and your CDN's. A small script on that page passes it to your own server, which reads the draft with a `Tachyon-Share: 1` header and renders it. Leave the header off and the read is a `404`, so a share link can never switch on a route written for your team's tokens.

Only someone who may publish the document can share it, since whoever decides what goes live should decide who sees it early. An Author gets a `403`, even on their own draft. The link ends the moment you revoke it, change your password, change role, or unpublish or trash the post. Signing out doesn't end it, because a week-long link that died when you closed your laptop would be no use to anybody. And for now you make links over the API or with a `share` key: there's no button for it in the admin.
