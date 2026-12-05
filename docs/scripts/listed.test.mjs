import { test } from "node:test";
import assert from "node:assert/strict";
import { listed } from "../src/lib/listed.mjs";

test("drafts and the 404 get no Markdown copy and stay out of llms-full.txt", () => {
  assert.equal(listed({ id: "install", data: {} }), true);
  assert.equal(listed({ id: "install", data: { draft: false } }), true);
  assert.equal(listed({ id: "secret", data: { draft: true } }), false);
  assert.equal(listed({ id: "404", data: {} }), false);
});
