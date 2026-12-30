---
title: "Write it in the editor or as Markdown. Read it back your way."
summary: "A rich text field stores one JSON tree, whether it was typed in the admin or sent as Markdown. Add ?format= to a read and the same field comes back as HTML, Markdown or plain text, so nothing on your side has to parse a page to find a heading."
description: "Rich text and blocks in TachyonCMS: written in the admin's editor or sent as Markdown, stored as JSON, and read back as JSON, HTML, Markdown or plain text."
status: today
sources:
  - README.md#what-works-today
  - README.md#pages-and-rich-text
  - README.md#pushing-and-pulling-content
  - https://docs.tachyoncms.com/rich-text
  - https://docs.tachyoncms.com/markdown-input
  - https://docs.tachyoncms.com/blocks
  - https://docs.tachyoncms.com/admin/writing-and-publishing
---

## One field, four ways out

Ever been handed a post as one lump of HTML, then written a regex to find its headings? The figure is the other way round. One post went in as Markdown, and what TachyonCMS kept is the JSON pane: a heading, two paragraphs, a bold mark and a link, each one a node your code can walk without a parser.

The other three panes are the same field, asked for three more ways. `?format=html` when your server renders the page. `?format=text` when all you want is the words, for a search index, say, or a meta description. And `?format=markdown`, which handed back exactly what was sent, character for character, so you can read a post, edit it in your own editor and send it straight back.

It works on any read of a collection or a global, one document or a whole list, and every rich text field in the answer switches together, including the ones inside documents a link pulled in.

## Written in the admin

<figure class="shot">
  <a href="/media/admin/s13-rich-text.png"><picture><source type="image/avif" srcset="/media/admin/s13-rich-text-680.avif 680w, /media/admin/s13-rich-text-1000.avif 1000w, /media/admin/s13-rich-text-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s13-rich-text-680.webp 680w, /media/admin/s13-rich-text-1000.webp 1000w, /media/admin/s13-rich-text-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s13-rich-text.png" alt="The edit screen for a bakery's post. The Content editor has a toolbar of formatting buttons, a Paragraph menu, list, quote and code buttons, then Link, Table and Insert. Below it, a paragraph about Sunday opening, a table of opening hours by day with Open and Close columns, a file card holding sunrise-over-the-hills.jpg with a Choose from library button, and a closing paragraph about cinnamon buns. On the right are the Publish box, the featured image and the categories." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>A table and a picture in the middle of a post. The picture sits in the text as a card you can swap from the media library.</figcaption>
</figure>

Your writers get an editor with a toolbar, and the toolbar holds only what the field allows. Give a summary field bold, italic and links, and that's all anyone sees there, keyboard shortcuts included. Tables are one button, and with the cursor in a table the same button adds or deletes a row or a column. `Insert` puts a linked document, a file from the media library or one of the field's blocks into the text, where each one sits as a card. A file's card carries its own fields, such as a caption, and a block's card holds the block's fields.

Paste from Word, Google Docs or a web page and the formatting the field knows comes along. Colors, fonts and anything else it doesn't know are dropped. Drop an image file onto the editor and it uploads, then lands in the text.

Opening a post never rewrites it, either. Text that came in through the API stays byte for byte as it was until somebody changes it in the admin.

## Or as Markdown, from wherever you write

Send `{"format": "markdown", "value": "…"}` in place of the JSON tree and it's stored as the same tree. It's GitHub-flavored Markdown, tables and task lists included, plus a few extensions for what plain Markdown has no words for. `[the menu](doc:pages/menu)` links to a document by its slug. `::cta{label="Order ahead" href="/order"}` drops in a block. `![](media:media/<id>)` places an image that's already in your library.

Markdown that doesn't fit is refused whole, with the line it's on: `line 3: raw HTML isn't allowed; the only tags are <u>…</u> and <br>`. Nothing gets half-converted. And if your posts already live as Markdown files in Git, `tachyon content push` puts the folder on a server, images and all.

## HTML you don't have to clean up

Drop it into a template and most of the work is done. It's escaped, and every `href` gets checked a second time on the way out. Want to link to a heading? Each one has an `id` made from its text, `h-sunday-hours` in the figure, and the prefix keeps it clear of ids on your own page. Links to other documents land on that collection's `url`, so `/blog/{slug}` becomes the post's real address. Images come with their width, height and alt text filled in, and once the image's collection makes sizes, as the Blog template's does, they arrive as a `<picture>` with AVIF and WebP sources. Without sizes, it's a plain `<img>`.

What's left is yours to finish. A block comes out as a `<div data-block="…">` with its fields as `data-*` attributes, and a document placed in the text as a `<div data-relationship>` around its first text field. How a callout or an author card should look on your site is up to you.

## Blocks, on a page or in the text

A landing page isn't one long text field. It's a hero, then a quote, then a call to action, in whatever order somebody wants this week. That's what a `blocks` field holds: rows, each one of the block types you define, each with its own fields and an `id` it keeps. Define a block type once as a shared block, and any content type can use it.

Rich text holds the same blocks in the flow of the writing, so a warning can sit between two paragraphs of a guide. You can filter into rows, too: `where[layout.heading][equals]=Welcome` searches every row that has a heading.

## A summary doesn't need a table

Nobody should be able to put a table in a one-line summary. `features` is where you say so: pick from twenty, `bold` through `table`, `codeBlock` and `upload`. Leave it out and the field takes everything. Narrow it later while posts still use what you took away, and the change stops to tell you how many documents won't fit, with examples. Send it again with `"confirm": true` to go ahead. Stored text is never rewritten behind your back.

## What it can't do yet

Rich text can be filtered only on whether it's there, never on what's in it, and it can't be sorted on. And Markdown has no way to say subscript or superscript, so those come back as plain text, while cell spans and open-in-a-new-tab are dropped on the trip.
