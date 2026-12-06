// "Add a blog to it" starts from the folder "Build an information website" ends with, kept in
// docs/tests/fixtures/tutorials/info-website-with-blog. Every file part one writes must match it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../src/content/docs/tutorials/info-website.md", import.meta.url), "utf8");
const fixture = new URL("../tests/fixtures/tutorials/info-website-with-blog/", import.meta.url);

test("the blog tutorial's fixture is what the information website tutorial writes", () => {
  const written = [...page.matchAll(/^cat > '?([^'\s]+)'? <<'EOF'\n([\s\S]*?)^EOF$/gm)];
  assert.ok(written.length >= 10, "expected part one's heredocs");
  for (const [, path, body] of written) {
    let want = body;
    // Step 8 changes the hero's heading before part one ends.
    if (path === "content/pages/home.md") want = want.replace("Coffee on the harbour wall", "Coffee and crab on the harbour wall");
    assert.equal(readFileSync(new URL(path, fixture), "utf8"), want, `${path} differs from tutorials/info-website.md`);
  }
});
