---
title: 'The page of 20 that read all 200,000 rows'
description: 'Four times a TachyonCMS list read the whole collection to show one page. What Postgres was doing, what fixed it, and the tests that keep it fixed.'
date: 2027-01-05T14:00:00Z
image: /media/blog/the-page-that-read-every-row/card.png
imageAlt: 'The page of 20 that read all 200,000 rows. Two figures side by side: 20 rows shown, 200,000 rows read.'
---

Ask a TachyonCMS list for 20 rows and you get 20 rows. Until last month, on a big enough collection, Postgres read every row in it to find them. Turn the page and it did it all again.

Nobody felt it, and that's the uncomfortable part. Twenty rows look the same whether the database read 21 or 200,000 to find them, and on a test database with a few hundred posts there's no delay to feel. You'd find out in production, a year in.

It happened four times, four different ways, and all four were fixed inside ten days, between 13 and 23 December. Here's each one: what Postgres was doing, what fixed it, and the test that fails if it ever comes back.

<figure>
  <a href="/media/blog/the-page-that-read-every-row/infographic.png"><picture><source type="image/avif" srcset="/media/blog/the-page-that-read-every-row/infographic-680.avif 680w, /media/blog/the-page-that-read-every-row/infographic-1000.avif 1000w, /media/blog/the-page-that-read-every-row/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/the-page-that-read-every-row/infographic-680.webp 680w, /media/blog/the-page-that-read-every-row/infographic-1000.webp 1000w, /media/blog/the-page-that-read-every-row/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/the-page-that-read-every-row/infographic.png" alt="Four lists that read every row. Each showed 20 rows and made Postgres read the collection to find them. One, an Author's list, pull request 554: before, the sort and limit sat outside the UNION ALL, so both copies were scanned and sorted, 2,744 buffers for page 1; after, each copy sorts and limits through its own index and the two short lists merge, 76 buffers. Test: no Sort node, three Limits. Two, a late cursor page, pull request 574: before, the resume condition was one OR, so the scan started at the top and filtered, 199,001 rows filtered out; after, a seek on (v, id) less than ($1, $2), or two seeks when ascending, 0 rows filtered out. Test: every scan starts at the cursor as an Index Cond, no Filter on the value. Three, a draft list sorted by a field, pull request 577: before, sort indexes covered the published copy only, up to 66,334 rows filtered out; after, the same index pair on the draft copy, 0 rows filtered out. Test: the cursor is an Index Cond on the draft value, and turning drafts off drops the pair. Four, the default list, newest edit first, pull request 584: before, nothing indexed updated_at or created_at, so every first page sorted the collection; after, an index on tenant, collection, time descending and id descending, three times, built in the background after start, read in index order. Test: no sequential or bitmap scan, no sort fed by a scan. What we took from it: defaults are the hot path; page 1 lies, and so does the Admin's sign-in, so test a far cursor page as an Author; assert the plan, Index Cond not Filter." width="1600" height="2414" loading="lazy" decoding="async" /></picture></a>
  <figcaption>All four on one page.</figcaption>
</figure>

## A little background

Every document lives in one `documents` table, and where drafts are on, each row carries two copies: the draft and the published one. Field indexes are per collection, and every sort index is partial: it skips the trash. Every sort ends on `id`, which makes the order total. That's what lets the API page by cursor, where the next page starts after the last row's sort value and id. The admin pages by number.

## One: an Author's list sorted the collection on every page

An Author sees their own drafts and everyone else's published copy. That list is two queries glued together with `UNION ALL`, one per copy, and the sort and limit sat outside the glue. No index reaches out there. So Postgres scanned both halves end to end, sorted the lot and kept 21 rows ([#522](https://github.com/tachyon-cms/tachyoncms/issues/522)). At 50,000 posts, page 1 in the API's default order, newest created first, touched 2,744 buffers.

Editors and Admins never saw it. They read one copy, which takes a different, already indexed path. Sign in as an Admin and you'd never have seen this one.

The fix in [#554](https://github.com/tachyon-cms/tachyoncms/pull/554) moves the sort and limit inside each half:

```sql
SELECT … FROM (
  (SELECT * FROM (<draft copy>)     … ORDER BY <order> LIMIT $n+1+$o)
  UNION ALL
  (SELECT * FROM (<published copy>) … ORDER BY <order> LIMIT $n+1+$o)
) AS documents
ORDER BY <order> LIMIT $n+1 OFFSET $o
```

Why can't that change the results? The halves never share a document, and the order is total, so any row on the page is also in the first `n + 1 + offset` of its own half. Now each half walks its own index backwards and stops early; one handed back 6 rows, the other 16. Page 1 went from 2,744 buffers to 76. The admin's own default order had to wait for bug four.

## Two: the further you paged, the more it read

The next one turned up while another cursor fix was in review, and became issue [#567](https://github.com/tachyon-cms/tachyoncms/issues/567). A page near the end of a 200,000-row list showed this in its plan:

```
Rows Removed by Filter: 196000
```

The condition that resumes after the cursor was one `OR` over the sort value, the id tie-break and the rows with no value. Postgres can't turn an `OR` like that into a place to start in the index. So it started at the beginning and filtered its way forward, discarding every row before the cursor. Page 1 was cheap. A page near the end read nearly the whole table. And the existing tests all passed, because they checked which index a list used, not where the scan began.

[#574](https://github.com/tachyon-cms/tachyoncms/pull/574) makes the resume point something an index can seek to. Descending, the sort and the tie-break run the same way, so a row comparison fits the index exactly:

```sql
WHERE (v, id) < ($1, $2)   -- index: (v DESC NULLS LAST, id DESC)
```

Ascending is trickier. The tie-break still runs downwards, so no single comparison fits. The query splits into two seeks instead: the rest of the cursor's tie run, `v = $1 AND id < $2`, then the values after it, `v > $1`. Rows with no value come last, read by a third limited scan only when the first two don't fill the page. Usually they do, and the plan (trimmed) says so plainly:

```
Index Scan using ix_live …  (actual rows=21)
  Index Cond: ((live = true) AND (id < '02959f0c-…'::uuid))
  Index Scan using ix_live …  (never executed)
```

Measured again for the fix, from a cursor after row 199,000, rows removed by filter went from 199,001 to zero.

## Three: drafts had no sort indexes at all

The admin reads drafts, because that's what writers edit. Sort indexes only covered the published copy. This one wasn't a surprise: it was a `shortcut:` comment in the index code and a line in our backlog. Click a column header on a draft list and Postgres scanned and sorted the collection. A cursor page filtered out between 1,367 and 66,334 rows, and an Author's between 60,000 and 133,337.

[#577](https://github.com/tachyon-cms/tachyoncms/pull/577) adds the matching pair on the draft copy, `(value, id DESC)` and `(value DESC NULLS LAST, id DESC)`, for every filterable top-level field where drafts are on. They're built `CONCURRENTLY` at the next start or schema change, and turning drafts off drops them. Rows filtered went to zero for drafts, and at most 320 for an Author, which are other people's drafts the query has to step over.

Indexes aren't free, and the pull request measured this one. Before, nothing indexed `draft`, so a draft save could be a heap-only update that touched no index at all. With the indexes, heap-only updates fell from 18-19% of saves to 2-6%, and the write-ahead log per save grew from 1.8 kB to 2.4-2.6 kB, not counting full-page images. Each index is about 8 MB at 200,000 rows, and every field gets two. The admin reads drafts on every sorted list, so we took that trade.

## Four: the default list itself

Here's the one that stings. Open any collection and the admin asks for `-updatedAt`, newest edit first. Nothing indexed `updated_at`. So the default view, the first page everybody sees, sorted every document in the collection. `createdAt` did the same.

It had been written down, too. The notes on #574 say the date columns "have no index, so they're a sort of the collection both before and after."

[#584](https://github.com/tachyon-cms/tachyoncms/pull/584) adds three indexes, one per time a list sorts on: the draft's `updated_at`, the published copy's own update time (so saving a draft doesn't reshuffle the published list), and `created_at`, which both copies share. Each is `(tenant_id, collection_id, <time> DESC, id DESC) WHERE deleted_at IS NULL`. Descending, that's the order itself. Ascending, Postgres walks it backwards and sorts only within each run of equal times.

What took the most thought was where to build them. A migration was the obvious place, and it would have broken. The migration runner holds a Postgres advisory lock. A second server starting at the same moment waits on that lock inside a statement, holding a snapshot. `CREATE INDEX CONCURRENTLY` on the first server then waits for that snapshot to end, and the second is waiting on the first. Postgres sees a deadlock and kills the build, leaving an invalid index that `IF NOT EXISTS` would skip for ever. Two replicas are enough.

So the server builds them in the background after start, one at a time, and drops and rebuilds anything a cut-short build left behind. Until they exist, lists are correct, just at the old speed.

The cost, again, in the open: every save sets `updated_at`, so once it's indexed no save can be heap-only. That share went from 5-13% to zero. Each index came to 34 MB over 460,000 rows.

One slow spot is left, and the pull request names it: page 1 of an ascending time sort still sorts a long run of equal oldest times, the kind a bulk import leaves. Covering it would double the write cost.

## Then the count was the slow part

With the rows nearly free, page 1's whole cost became the `SELECT count(*)` behind "N items". The admin asked for it on every page turn and every sort, though the total can't change when all you did was turn the page. [#587](https://github.com/tachyon-cms/tachyoncms/pull/587) keeps the last total and counts again only when what the list matches changes, after your own changes (trash, undo, upload, a bulk action), or when the page in front of you doesn't fit the kept total. The trade, stated in the pull request: someone else's publish can take until your next filter change or reload to show up in the count.

## How each one stays fixed

None of these tests time anything; a loaded CI machine would make that flaky. They run `EXPLAIN` on the real generated SQL and check the plan's shape, which doesn't wobble. Two of the assertions, as they stand:

```rust
// An Author's newest-first list: no Sort node, three Limits.
assert!(!lines.iter().any(is_sort) && limits(&lines) == 3, "{lines:#?}");
// A time sort: no scan of the whole table, ever.
assert!(!lines.iter().any(|l| l.contains("Seq Scan") || l.contains("Bitmap")));
```

What each test holds to:

- [`a_mixed_list_limits_each_copy_through_its_index`](https://github.com/tachyon-cms/tachyoncms/blob/main/crates/tachyon-db/tests/indexes.rs) wants no Sort node and three Limits on an Author's newest-first list.
- `a_late_cursor_page_seeks_to_the_cursor`, over 20,000 rows, wants every scan to start at the cursor as an `Index Cond` on the sort value, and no `Filter` reading it.
- `the_built_in_time_sorts_read_their_index` allows no sequential or bitmap scan, no sort fed straight by a scan, and on a cursor page, the time as an `Index Cond`, never a `Filter`.
- `ensure_builds_the_time_indexes_once_and_repairs_them` runs two builds at once and wants both to finish, then plants invalid indexes and leftovers and wants one more run to clean them up.

The pull requests for bugs one, two and three each say their test fails without the fix. Beside them, a walk in `listing.rs` pages through every sort, both ways, for published, draft and Author reads, and checks the pages join up with nothing missed or repeated. A faster query that drops a row isn't a win.

## What we'd tell ourselves in November

Defaults are the hot path. Nobody chooses `-updatedAt`; everybody runs it. The order you didn't pick is the one to check first.

The first page lies. So does the fastest role. Two of these hid behind a quick page 1 and an Admin's sign-in. Test a cursor page from the far end, signed in as an Author. And know that a deep page by number still walks every row it skips; no index fixes that.

Write the shortcut down. Two of the four were written down, in the code or in a pull request, before anybody felt them. They got fixed on our schedule, not found by somebody whose admin had slowed to a crawl.

If you want to see what your own list asks of Postgres, the tests in [`crates/tachyon-db/tests/indexes.rs`](https://github.com/tachyon-cms/tachyoncms/blob/main/crates/tachyon-db/tests/indexes.rs) are a decent template. Copy the assertions, not just the index.
