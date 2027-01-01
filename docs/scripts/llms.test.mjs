// llms.txt lists the CLI's commands by hand; every command that has a page must be on it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

test("llms.txt names every tachyon command the CLI pages document", () => {
  const llms = readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8");
  const line = llms.split("\n").find((l) => l.startsWith("- [CLI]"));
  const pages = readdirSync(new URL("../src/content/docs/cli/", import.meta.url)).filter((f) => /^tachyon-.+\.md$/.test(f));
  for (const page of pages) {
    const name = page.replace(/^tachyon-|\.md$/g, "");
    // A command whose own name has a hyphen, like setup-token, has no subcommands.
    if (name === "setup-token") {
      assert.match(line, /`tachyon setup-token`/, `${page} isn't in llms.txt's CLI line`);
      continue;
    }
    const [group, sub] = name.split("-");
    const named = sub ? new RegExp(`tachyon ${group} [a-z|]*\\b${sub}\\b`) : new RegExp(`tachyon ${group}\\b`);
    assert.match(line, named, `${page} isn't in llms.txt's CLI line`);
  }
});
