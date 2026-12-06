import { test } from "node:test";
import assert from "node:assert/strict";
import { absoluteHtml, absoluteMarkdown } from "../src/lib/absolute.mjs";

const site = "https://tachyoncms.com";

test("href, src and every srcset candidate become absolute; other URLs stay", () => {
  const html = '<a href="/blog">b</a><img src="/a.png" srcset="/a-680.avif 680w, /a-1000.avif 1000w"><a href="https://x.org/">x</a><img src="//cdn.example/x.png"><a href="#top">t</a>';
  assert.equal(
    absoluteHtml(html, site),
    '<a href="https://tachyoncms.com/blog">b</a><img src="https://tachyoncms.com/a.png" srcset="https://tachyoncms.com/a-680.avif 680w, https://tachyoncms.com/a-1000.avif 1000w"><a href="https://x.org/">x</a><img src="//cdn.example/x.png"><a href="#top">t</a>',
  );
});

test("Markdown links and raw HTML become absolute, code doesn't", () => {
  const md = [
    "See [access rules](/access-rules) and <a href=\"/x\">x</a>.",
    "Write `[x](/a \"Title\")` to link.",
    "``a ` [y](/b) ``",
    "```md",
    "[x](/a \"Title\")",
    "<img src=\"/c.png\">",
    "```",
    "~~~",
    "[z](/c)",
    "~~~",
    "After [docs](/docs).",
  ].join("\n");
  const out = absoluteMarkdown(md, site).split("\n");
  assert.equal(out[0], 'See [access rules](https://tachyoncms.com/access-rules) and <a href="https://tachyoncms.com/x">x</a>.');
  assert.equal(out[1], 'Write `[x](/a "Title")` to link.');
  assert.equal(out[2], "``a ` [y](/b) ``");
  assert.deepEqual(out.slice(3, 10), ["```md", '[x](/a "Title")', '<img src="/c.png">', "```", "~~~", "[z](/c)", "~~~"]);
  assert.equal(out[10], "After [docs](https://tachyoncms.com/docs).");
});

test("a stray backtick doesn't turn the paragraphs after it into code", () => {
  const md = "a stray ` backtick\n\n[q](/q)\n\n`code`";
  assert.equal(absoluteMarkdown(md, site), "a stray ` backtick\n\n[q](https://tachyoncms.com/q)\n\n`code`");
});
