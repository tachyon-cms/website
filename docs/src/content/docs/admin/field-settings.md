---
title: Field settings
description: Every field type the admin's builder offers, in the words it uses, with each setting and the schema key it writes. New in v0.6.0.
---

Open a field in the [builder](/admin/content-types#the-builder) and its settings unfold under the row. This page lists them for every type, by the names the builder uses, with the schema option each one writes, so you can move between the admin and a [schema file](/schema-files) without guessing. [Field types](/reference/field-types) is the same ground from the schema's side.

New in v0.6.0.

## The sections every field has

Settings come in the same sections, in the same order, for every type. A section with nothing in it for a type isn't shown.

| Section | Settings | Writes |
|---|---|---|
| Basics | `Label`; `Name in the API`, with `Change` to [rename](/admin/content-types#rename-a-field-or-replace-it); `Required` for fields that hold a value; `Help text`; `Placeholder` for Text, Paragraph text, Number, Email, Web address and Dropdown; `Change type` where a type can change without losing what's stored | `label`, `name`, `required`, `admin.description`, `admin.placeholder`, `type` |
| Rules | The type's limits, below. `No two items may share this value` and `Fast filtering and sorting`, at the top level, for types that can have them | `unique`, `filterable` |
| Default value | The value a new document starts with, set with the same control writers use | `default` |
| Display | `Width` (a size like 50% or 240px), `Show in the sidebar` (top level only), `Hidden`, `Read-only`, `Show only when…` | `admin.width`, `admin.position`, `admin.hidden`, `admin.readOnly`, `admin.condition` |
| Advanced | `Value from linked content`, and the field's access rules, shown as stored | `virtual` |

### Show only when…

A field can wait for another one. Pick a field, then `is`, `is not`, `is one of`, `has a value` or `is empty`, then a value where one's needed. The list only offers fields the condition can reach: not the field itself or one inside it, not a group, and inside a repeater or block only fields in the same row. If the field it watches is removed or renamed away, the row says so until you fix it.

### Value from linked content

Instead of storing a value, a field can show one through a link: the author's name on a post, say. Pick the `Link field here`, then the `Field to show` in the content type it links to. The field takes that field's type and choices, and stops being required, unique or filterable. It shows read-only to writers. Turn it off and the field stores its own value again, starting empty. It's offered only on fields holding one value of a kind a link can show (not a slug, list or link field), outside repeaters and blocks. Turning it on for a saved field deletes what the field stores, and the review counts it. [Joins and virtual fields](/joins-and-virtual-fields#virtual-fields) has the server's rules.

### The person who creates it

On a collection, a top-level link to Users holding one user, with no filter, can default to `The person who creates it`. Pick who may change it afterwards: `Only Admins can change it afterwards` or `Admins and Editors can change it`. That writes `default: "$user.id"` and the field's access rules for you.

## Basic

| Type | Rules and other settings | Schema `type` |
|---|---|---|
| Text | `Min length`, `Max length`. `Holds a list of values`, with `Min items` and `Max items` | `text`, with `minLength`, `maxLength`, `hasMany`, `minRows`, `maxRows` |
| Paragraph text | `Min length`, `Max length` | `textarea`, with `minLength`, `maxLength` |
| Number | `Minimum`, `Maximum`, `Whole numbers only`. `Holds a list`, with `Min items` and `Max items` | `number`, with `min`, `max`, `integer`, `hasMany`, `minRows`, `maxRows` |
| Yes / No | None | `boolean` (a stored `checkbox` shows here too) |
| Date | `Date only, no time` | `date`, with `dateOnly` |
| Email | None | `email` |
| Web address | None | `url` |
| Slug (part of the URL) | `Made from`: a top-level text field | `slug`, with `from` |

A slug can't be `Made from` a field that has a read rule, since the slug would show its text to everyone who reads the slug. `Review and save` refuses it, and the message lands on the row it names: the slug, or the field you just gave the rule. [Slugs and read rules](/reference/field-types#slug) has the details.

`Holds a list of values`, `Holds a list` and `Date only, no time` change how values are stored, so you set them before the field's first save; after it, they're read-only. [Rename a field, or replace it](/admin/content-types#rename-a-field-or-replace-it) explains why. `Min items` and `Max items` stay editable.

## Choices

| Type | Settings | Schema `type` |
|---|---|---|
| Dropdown | `Choices`; `Allow more than one`, set before the field's first save | `select`, with `options` and `multiple` |
| Radio buttons | `Choices` | `radio`, with `options` |

Each choice has a `Label` and a `Stored value`, which follows the label until you edit it. The stored value is what the API returns, so change it with care once documents hold it. When every label matches its value, the schema stores plain values; otherwise it stores `{label, value}` pairs.

## Content

| Type | Settings | Schema `type` |
|---|---|---|
| Rich text | `Tools`, or `All tools`; `Links and embeds may point at`; `Blocks in the text`; `Images and files in the text`, each with fields of its own | `richText`, with `features`, `relationTo`, `blocks`, `upload` |
| Image or file | `Files from`; `Holds several links`, with `Min items` and `Max items`; `Populate at most N levels deep`; `Show a preview`; `Only offer items that match…` | `upload`, with `relationTo`, `hasMany`, `minRows`, `maxRows`, `maxDepth`, `displayPreview`, `filterOptions` |
| Link to other content | `Links to`; `Holds several links`, with `Min items` and `Max items`; `Populate at most N levels deep`; `Only offer items that match…` | `relationship`, with the same options |
| Group | Its own fields, as a list under the row | `group` |
| Repeater | `Min rows`, `Max rows`; its own fields | `array`, with `minRows`, `maxRows` |
| Flexible content (blocks) | `Min blocks`, `Max blocks`; `Block types` | `blocks`, with `minRows`, `maxRows`, `blocks` |

A rich text tool can't be turned off while a setting needs it. The builder says which to clear first, as in `Untick everything under Links and embeds may point at first`.

`Links to` lists collections only. Ticking more than one lets the field link to any of them. If the one you want isn't there, the builder says `Don't see it? Create the content type first.`: each save is one content type, so make the target, then come back.

`Only offer items that match…` builds a filter from the linked content type's fields, where every row has to match. A stored filter with OR groups can't be shown that way. It appears as `Custom filter (kept as is)`, with `Remove`.

`Holds several links` can change on a saved field. Going from one to several keeps every link. Going back keeps the first, and the review counts the posts that lose the rest.

### Block types

Each block type in a Flexible content field has a singular and plural label, a slug, and fields of its own. The slug is set from the label when you add it, then fixed once saved. `Add block type` offers `New block type` or `Use a shared block`. A shared block shows as `Shared: Call to action`, with `Edit it`, which opens its own builder, and `Remove from here`.

A field needs at least one block type: `Keep at least one block type`.

## Layout

Layout fields arrange the edit screen. They store nothing themselves, so moving a field into or out of one, or between them, never touches content. The exception is a tab stored under a name, which holds its fields as a group does.

| Type | Settings | Schema `type` |
|---|---|---|
| Side by side (row) | Its fields; each field's `Width` is its column | `row` |
| Collapsible section | `Title`; `Start closed` | `collapsible`, with `label`, `initiallyCollapsed` |
| Tabs | A row per tab, each with a `Label`, `Store fields under a name` and its fields; `Add tab` | `tabs` |

`Store fields under a name` makes a tab hold its fields the way a group does, under that name in the API. Giving a saved tab a name, or taking one away, moves its fields to another level, so what they hold doesn't follow. The builder says so before it's applied, with `Move anyway`.

## Advanced

| Type | Settings | Schema `type` |
|---|---|---|
| Code | `Language`, typed, with suggestions such as `html`, `css`, `javascript`, `json` and `sql` | `code`, with `language` |
| JSON | None | `json` |
| Map point | None | `point` |
| Items that link here (join) | `Content type` and `Link field there`; `Items per page` (1 to 100); `Sort by`, `Ascending` or `Descending`; `Only items that match…` | `join`, with `collection`, `on`, `defaultLimit`, `defaultSort`, `where` |
| Value from linked content (virtual) | `Link field here`, `Field to show` | the target's type, with `virtual` |

A join lists the items whose link field points here, such as a category's posts. It needs something to point here first: `Nothing links here yet. Add a Link to other content field that points here first.` It isn't offered inside a repeater or a block, or on a settings page.

## Change a field's type

`Change type`, in Basics, offers only the changes that keep what's stored:

| From | To |
|---|---|
| Text, holding one value | Paragraph text, Code |
| Paragraph text | Text, Code |
| Code | Text, Paragraph text |
| Dropdown, one choice | Radio buttons |
| Radio buttons | Dropdown |
| Image or file | Link to other content |
| Link to other content | Image or file, when every content type it links to holds files |

Anything else reads `To make this a different kind of field, add a new field and remove this one.`
