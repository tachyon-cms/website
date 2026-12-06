// The tutorial header's front matter (src/lib/frontmatter.mjs), as content.config.ts uses it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "astro/zod";
import { extraFields, metaLine } from "../src/lib/frontmatter.mjs";

const schema = z.object(extraFields(z));

test("a tutorial's time, cost and tested run read as one line of short sentences", () => {
  const data = schema.parse({ time: "15 minutes", cost: "about 10 cents", tested: { version: "0.4.0", date: new Date("2026-12-05"), by: "hand" } });
  assert.equal(metaLine(data), "15 minutes. Costs about 10 cents. Tested with v0.4.0 on 5 December 2026.");
});

test("each part is optional, and a page with none gets no line", () => {
  assert.equal(metaLine(schema.parse({ time: "5 minutes" })), "5 minutes.");
  assert.equal(metaLine(schema.parse({ tested: { version: "0.4.0", date: "2026-12-05", by: "ci" } })), "Tested with v0.4.0 on 5 December 2026.");
  assert.equal(metaLine(schema.parse({})), undefined);
});

test("a tested run needs a bare version, a date and who ran it", () => {
  const bad = [
    { version: "v0.4.0", date: "2026-12-05", by: "ci" },
    { version: "0.4.0", date: "not a date", by: "ci" },
    { version: "0.4.0", date: "2026-12-05", by: "someone" },
    { version: "0.4.0", date: "2026-12-05" },
    { version: "0.4.0", date: "2026-12-05", by: "ci", extra: 1 },
  ];
  for (const tested of bad) assert.equal(schema.safeParse({ tested }).success, false, JSON.stringify(tested));
});
