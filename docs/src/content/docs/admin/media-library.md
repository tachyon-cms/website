---
title: Media library
description: Upload files in the admin, singly, in bulk or from an address; sort them into folders, crop images, set a focal point and pick files for fields. New in v0.5.0.
---

Every [upload collection](/uploads) opens in the admin as a media library: a grid of thumbnails you can drop files onto. It's where pictures go in, get their alt text, and get cropped, and it's what opens when a post needs a featured image.

New in v0.5.0, with the [admin](/admin). Files can still go in over the API: see [Uploads](/uploads).

## Browse the library

The library opens as a grid of tiles, each with its thumbnail, or an icon for a file that isn't an image. A thumbnail is the collection's `adminThumbnail` size when it has one. Under `View`, `Grid` and `List` switch between the tiles and an ordinary [list](/admin/writing-and-publishing#find-what-youre-after), with checkboxes and bulk actions. Your browser remembers which you picked, for each collection.

The search box looks in `filename`, then any fields in the collection's `admin.listSearchableFields`. A file goes by its title field when it has one, and by its file name when it doesn't.

New in v0.7.0, `Filter` offers the file's `Type` (`contains`, `is`, `is not`) and `Size` (`is less than`, `is more than`), beside the collection's own fields. You type a size in MB, the unit the library shows sizes in. `Images only`, next to `Filter`, adds `Type contains “image/”` in one press, and a second press takes it off.

## Upload files

`Upload` on the library opens the drop zone. Drop a file on it, or use `Choose a file`. The line under it says what the collection takes, from its `mimeTypes` and `filesizeLimit`: `Images, up to 20 MB.` A file of the wrong type, or too big, is turned away before it's sent, with the reason: `menu.pdf is application/pdf; this collection takes image/*.` The server checks again anyway. The dashboard's `Upload` link opens the create screen for a single file instead.

The drop zone takes several files at once only when the collection has `"bulkUpload": true`. Then it says `Drop files here to upload, or` and `Choose files`.

Each file shows its own progress bar with `Cancel`. When they're done, a line counts them up, as in `3 uploaded` or `1 refused`, and a refused file says why. Sizes are made after the upload, so a new image shows `Processing sizes…` for a moment, and the admin checks back until they're there.

### Fields a file needs first

When the collection has a required field with no default, such as the Blog starter's `Alt text`, the admin asks for it before anything is sent. A form headed `Details for 2 files` has a row of those fields per file, then `Upload 2 files`, or `Don't upload` to drop them all. Only fields you're allowed to set are asked for; the rest are left to the server.

### From an address

`Add from URL` takes an address instead of a file. The server fetches it, so the [same checks](/uploads#paste-from-a-url) apply as over the API: the collection's `allowList`, and no private addresses. It's there unless the collection sets `"pasteURL": false`.

### Into a folder

In a collection with [folders](/uploads#folders), the library shows the folder you're in as tiles first, with a trail back out such as `All media › Products`. Files you upload go into the folder you're looking at. If you may upload but not file things in folders, the library says `Files you upload here go to All media, not this folder.`

`New folder` makes one where you are. To move files, tick them and choose the `Move to folder` [bulk action](/admin/writing-and-publishing#act-on-many-at-once).

## A file's own page

Open a file and you get the usual edit screen for the collection's fields, `Alt text` for instance, with a panel on the right about the file: a preview, `File name`, `Type`, `Size`, `Dimensions`, its `URL` with `Copy URL`, and each of its `Sizes`. A file that isn't an image has `Open file` instead of a preview.

`Replace file` uploads a new file in place of the old one, keeping the document and everything that links to it. The collection can hide it with `"hideRemoveFile": true`.

On the create screen, the file is required unless the collection sets `"filesRequiredOnCreate": false`. `"hideFileInputOnCreate": true` leaves the file out of the create screen altogether.

## Set the focal point and crop

`Edit image` on an image's page opens it in a dialog, with two tools.

The focal point is the part of the picture that should stay in view when a size crops it. Click or drag on the image to put it there. On the keyboard, the arrow keys move it 1% at a time, or 10% with Shift. It reads back as `40% across, 50% down`.

The crop is a frame with a handle on each corner and edge. Drag a handle, or focus one and use the arrow keys, 1% at a time or 10% with Shift. `X`, `Y`, `Width` and `Height` boxes set it by number, as percentages, and a line under them says what you'll get: `Crops to 1920 × 1600 px`. `Reset` puts it back to the whole picture.

:::caution[Cropping replaces the file]
The dialog says so: `Cropping replaces the file. The original isn't kept, so a second crop cuts the cropped image.` The server makes a new file and new sizes from the cropped picture. Saving also saves anything else you changed in the form.
:::

`Edit image` is there for images the server can resize, when the collection allows a crop or a focal point. `"crop": false` or `"focalPoint": false` turns each tool off, as in the [API](/uploads#crop-and-focal-point).

## Pick a file for a field

An `upload` field on a post, a featured image say, shows the file it holds with its thumbnail. `Choose from library` opens the library in a dialog, titled `Choose from Media`, where you can search, open folders, or switch to `Upload new` and add one there. Pick a file, then `Done`. Where the field has [`filterOptions`](/fields#upload), the dialog offers only the files it takes. From v0.7.0 the server works that out with [`linkedFrom`](/relationships#list-only-what-a-link-will-take), so the admin never holds a copy of the filter.

A field that holds several files lists them in order, and each one moves and goes the way [relationship](/admin/writing-and-publishing#edit-a-document) picks do. `displayPreview`, on the field or else on the collection, decides whether a link shows its thumbnail.

Rich text holds files too: `Insert` on the toolbar adds one from the field's upload collections, and pasting an image file uploads it. [Write rich text](/admin/writing-and-publishing#write-rich-text) has more.
