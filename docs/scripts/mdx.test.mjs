// How an MDX page reads in its Markdown copy (src/lib/mdx.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { flatten } from "../src/lib/mdx.mjs";

const opts = {
  mdx: true,
  snippet: (name) => [
    { label: "curl", lang: "sh", code: `curl ${name}` },
    { label: "Python", lang: "py", code: "print('$&')" },
  ],
  diagram: (name) => (name === "drafts" ? "/_astro/drafts.abc.svg" : undefined),
};

test("components come out as Markdown", () => {
  const page = [
    "import Snippet from '../../components/Snippet.astro';",
    "import { Tabs, TabItem } from '@astrojs/starlight/components';",
    "",
    "Intro.",
    "",
    '<Snippet name="sign-in/bearer" />',
    "",
    '<Tabs syncKey="pkg">',
    '  <TabItem label="npm">',
    "",
    "```sh",
    "npm i x",
    "```",
    "",
    "  </TabItem>",
    "</Tabs>",
    "",
    '<Video slug="start-here-compose" title="Start it" youtube="https://www.youtube.com/watch?v=x" />',
    "",
    "![How it flows](../../assets/diagrams/drafts.svg)",
  ].join("\n");
  assert.equal(
    flatten(page, opts),
    [
      "Intro.",
      "",
      "**curl**",
      "",
      "```sh",
      "curl sign-in/bearer",
      "```",
      "",
      "**Python**",
      "",
      "```py",
      "print('$&')",
      "```",
      "",
      "**npm**",
      "",
      "```sh",
      "npm i x",
      "```",
      "",
      "[Video: Start it](/media/video/start-here-compose.mp4) ([captions](/media/video/start-here-compose.vtt), [on YouTube](https://www.youtube.com/watch?v=x))",
      "",
      "![How it flows](/_astro/drafts.abc.svg)",
    ].join("\n"),
  );
});

test("code blocks keep their contents, and lose only the run mark", () => {
  const page = "```sh run\ncurl x\n```\n\n```mdx\nimport A from 'a';\n<Tabs>\n```";
  assert.equal(flatten(page, opts), "```sh\ncurl x\n```\n\n```mdx\nimport A from 'a';\n<Tabs>\n```");
});

test("a plain Markdown page only gets its diagram links and run marks changed", () => {
  const page = "![x](../../assets/diagrams/drafts.svg)\n\n```sh run\nls\n```";
  assert.equal(flatten(page, { ...opts, mdx: false }), "![x](/_astro/drafts.abc.svg)\n\n```sh\nls\n```");
});

test("a component the flattener can't place, or a missing diagram, fails the build", () => {
  assert.throws(() => flatten('Text <Video slug="a" title="b" /> inline.', opts), /must sit on lines of its own/);
  assert.throws(() => flatten("![x](../../assets/diagrams/nope.svg)", opts), /no built diagram nope/);
  assert.throws(() => flatten('<Aside type="note" />', opts), /<Aside> must sit on lines of its own, and be one mdx.mjs knows/);
  assert.throws(() => flatten("Text\n\n{frontmatter.title}\n", opts), /expression \{frontmatter.title\}/);
  // An expression in a sentence is one too.
  assert.throws(() => flatten("Made by {props.author} for you.", opts), /expression \{props.author\}/);
  assert.doesNotThrow(() => flatten("A literal \\{brace} is text.", opts));
  // A snippet's code is code, braces and all.
  const json = { ...opts, snippet: () => [{ label: "curl", lang: "sh", code: `curl -d '{"a": 1}'` }] };
  assert.match(flatten('<Snippet name="x" />', json), /-d '\{"a": 1\}'/);
  // A stray backtick doesn't open a code span that hides what comes after it.
  assert.throws(() => flatten("A stray ` then <Aside /> and ``a`` pair.", opts), /<Aside>/);
  assert.throws(() => flatten("Ticks `` then <Aside /> then ` one.", opts), /<Aside>/);
  // Named in backticks, a component is prose, not a component.
  assert.doesNotThrow(() => flatten("Use `<Aside>` and `{x}` sparingly.", opts));
  // Nor is JSON in a code block indented under a list item.
  assert.doesNotThrow(() => flatten("1. Send:\n\n   ```json\n   {\"a\": 1}\n   ```\n", opts));
});
