---
title: "Every picture in one library, cropped around the part that matters."
summary: "Drop files into the media library, make alt text something nobody can skip, and set a focal point the sizes crop around. Every image comes back in AVIF and WebP, stored on disk or in your own bucket, and served under the same access rules as the rest of your content."
description: "A media library that can require alt text before upload, with crop and focal point, AVIF and WebP sizes, five storage backends, and access rules on files."
status: today
sources:
  - README.md#what-works-today
  - README.md#uploads-and-the-media-library
  - https://docs.tachyoncms.com/admin/media-library
  - https://docs.tachyoncms.com/uploads
  - https://docs.tachyoncms.com/storage
---

## One library, wherever the file is needed

Every site has a pile of images somewhere. Covers, headshots, the shop front, a PDF price list that someone keeps asking about. Here they live in a collection like the rest of your content, and in the admin that collection opens as a grid you can drop files onto. Switch to `List` when you'd rather tick boxes and act on many at once. Hunting for one file among hundreds? Filter by type or size, or press `Images only`.

<figure class="shot">
  <a href="/media/admin/s08-library.png"><picture><source type="image/avif" srcset="/media/admin/s08-library-680.avif 680w, /media/admin/s08-library-1000.avif 1000w, /media/admin/s08-library-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s08-library-680.webp 680w, /media/admin/s08-library-1000.webp 1000w, /media/admin/s08-library-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s08-library.png" alt="The Media library for the bakery's blog, in Grid view. Under the Upload and Edit fields buttons is a drop zone reading Drop a file here to upload, or, with Choose a file and Add from URL, and the line Images. Below a search box and a Filter button, five tiles show the pictures: flour-and-wheat.jpg, the-shop-front.jpg, morning-coffee.jpg, sunrise-over-the-hills.jpg and sourdough-on-the-bench.jpg, each with a Trash link." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The bakery's library: five made-up pictures, a drop zone, and Add from URL for a picture that already lives somewhere else.</figcaption>
</figure>

The same library opens in a dialog when a post needs a featured image, so a writer picks a picture, or uploads one, without leaving the post. Paste an image into rich text and it uploads and lands in the text.

## Alt text before anything goes up

If the collection says alt text is required, as the Blog template does, the admin asks for it before a single byte is sent. Each file gets its own row, under a heading like `Details for 2 files`, and the button says `Upload 2 files`. Nobody gets to promise they'll come back and describe it later.

<figure class="shot">
  <a href="/media/admin/s12-upload.png"><picture><source type="image/avif" srcset="/media/admin/s12-upload-680.avif 680w, /media/admin/s12-upload-1000.avif 1000w, /media/admin/s12-upload-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s12-upload-680.webp 680w, /media/admin/s12-upload-1000.webp 1000w, /media/admin/s12-upload-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s12-upload.png" alt="The Details for 1 file form below the drop zone of the Media library. Under the file name flour-and-wheat.jpg, an Alt text box marked required holds A sack of flour beside stalks of wheat, and below it are the buttons Upload 1 file and Don't upload." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Required fields come first. Here that's the alt text, and the upload waits for it.</figcaption>
</figure>

A file the collection won't take is turned away in the browser, with the reason: `menu.pdf is application/pdf; this collection takes image/*.` The server checks again anyway, and it reads the type from the bytes, so a program renamed `holiday.jpg` gets refused there too.

## The part of the picture that matters

A card wants a square, the hero wants a wide strip, and the baker's face mustn't end up cropped out of both. `Edit image` lets you click the part of the picture that should stay in view, or move the point with the arrow keys, and every size is cut around it.

<figure class="shot">
  <a href="/media/admin/s08-focal-point.png"><picture><source type="image/avif" srcset="/media/admin/s08-focal-point-680.avif 680w, /media/admin/s08-focal-point-1000.avif 1000w, /media/admin/s08-focal-point-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s08-focal-point-680.webp 680w, /media/admin/s08-focal-point-1000.webp 1000w, /media/admin/s08-focal-point-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s08-focal-point.png" alt="The Edit image dialog over a picture of the sun rising behind green hills. A round focal point marker sits on the sun, crop handles frame the edges, and beside the image are crop settings for X, Y, width and height, with a note that the arrow keys move the focal point. The focal point reads 70% across, 50% down, and the crop line reads Crops to 1600 × 1000 px." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Put the point on the sun and every size keeps the sun in it.</figcaption>
</figure>

There's a crop in the same dialog, by handle or by number, and it tells you what you'll get before you save: `Crops to 1600 × 1000 px`. It also tells you that cropping replaces the file, since the original isn't kept.

## AVIF and WebP, without a plugin

Give the collection the sizes you want (a thumbnail and a card, say) and every image you upload comes back at each of them with AVIF and WebP copies beside it, ready for a `<picture>` element. You also get the width, the height and a blurhash for a blurred placeholder. Sizes are made a second or so after the upload rather than during it, so a big photo never holds up the save.

On the way in, GPS and other EXIF data is stripped, a photo shot sideways is turned upright, and SVGs lose their scripts. Open an SVG, HTML or XML file from its TachyonCMS URL and it downloads rather than opening as a page, though an `<img>` tag still shows the SVG. Files a bucket serves itself, from its own public URL, don't get that yet.

## Your disk, or your bucket

Files go to local disk out of the box. Point a collection at S3, Cloudflare R2, Azure Blob Storage or Google Cloud Storage instead, and MinIO or any other S3-compatible store works too. Keys come only from the environment; write one into the config file and the server refuses to start, because config files get committed. Big files can go from the browser straight into the bucket, and private ones can be handed out as short-lived signed links.

## Files follow the same rules

A file is part of its document, so it answers to the same access rules. A draft's file is never public. A file you can't read is a 404, as if it weren't there. An old version's file isn't served at all, though restoring that version brings its picture back.

## What it can't do yet

A crop can't be undone, because the original isn't kept, so hang on to your own copy if you might want the whole picture later. And storage is the list above: nothing else plugs in yet.
