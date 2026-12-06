import { after, test } from "node:test";
import { spawn, spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { missing, normalise, pageDir, runPage, runnablePages, steps } from "./run-page.mjs";

const page = [
  "```sh run",
  "curl -X POST localhost:3000/api/setup",
  "```",
  "",
  "```sh",
  "curl localhost:3000/not-run",
  "```",
  "",
  '<Snippet name="sign-in/bearer" />',
  "",
  "```json",
  '{"token": "tcs_…"}',
  "```",
  "",
  "```sh run",
  "echo hi",
  "```",
  "Some prose.",
  "```json",
  '{"not": "its answer"}',
  "```",
].join("\n");

test("a page's steps are its sh run blocks and snippets, each with the json block straight after it, if no prose comes between", () => {
  const found = steps(page).map(({ kind, line, expect, name }) => ({ kind, line, expect, name }));
  assert.deepEqual(found, [
    { kind: "code", line: 1, expect: undefined, name: undefined },
    { kind: "snippet", line: 9, expect: '{"token": "tcs_…"}', name: "sign-in/bearer" },
    // Prose sits between it and the json block, so that block isn't its answer.
    { kind: "code", line: 15, expect: undefined, name: undefined },
  ]);
});

test("ids, times and tokens become placeholders, and nothing else changes", () => {
  assert.deepEqual(
    normalise({
      id: "01a1845f-156e-7727-ab67-49704587395b",
      exp: "2026-11-27T21:16:26.401599758Z",
      token: "tcs_abc",
      key: "tcy_…",
      n: 3,
      list: ["2026-10-28T21:16:26Z", "plain"],
    }),
    { id: "<uuid>", exp: "<time>", token: "<tcs_token>", key: "<tcy_token>", n: 3, list: ["<time>", "plain"] },
  );
});

test("an answer may hold more than the page shows, but not less or different", () => {
  assert.deepEqual(missing({ a: 1 }, { a: 1, b: 2 }), []);
  assert.deepEqual(missing({ a: { b: 1 } }, { a: { b: 2 } }), ["$.a.b: expected 1, got 2"]);
  assert.deepEqual(missing({ a: 1 }, {}), ["$.a: missing"]);
  assert.deepEqual(missing([1, 2], [1]), ["$: expected 2 items"]);
  assert.deepEqual(missing({ a: [] }, { a: "x" }), ["$.a: expected 0 items"]);
});

test("the examples stack runs the release the docs describe", () => {
  const version = readFileSync(new URL("../cli-version.txt", import.meta.url), "utf8").trim();
  const compose = readFileSync(new URL("../tests/compose.yml", import.meta.url), "utf8");
  assert.match(compose, new RegExp(`ghcr\\.io/tachyon-cms/tachyoncms:v${version.replaceAll(".", "\\.")}@sha256:[0-9a-f]{64}`));
  assert.match(compose, /postgres:17@sha256:[0-9a-f]{64}/);
});

test("at least one page has examples to run, so the docs-examples job never passes on nothing", () => {
  assert.ok(runnablePages().length > 0);
});

test("a session token in the page doesn't match an API key in the answer", () => {
  assert.notDeepEqual(normalise("tcs_abc"), normalise("tcy_abc"));
});

// runPage on pages that need no server: plain shell, Node and a curl to a closed port.
const run = (lines, snippets = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "run-page-test-"));
  for (const [name, code] of Object.entries(snippets)) {
    mkdirSync(join(dir, "snippets", name.split("/")[0]), { recursive: true });
    writeFileSync(join(dir, "snippets", name), code);
  }
  const file = join(dir, "page.md");
  writeFileSync(file, lines.join("\n"));
  return runPage(file, dir, join(dir, "snippets"));
};

test("Node steps see the variables shell steps exported", () => {
  const page = ["```sh run", "export TOKEN=tcs_example", "```", "", '<Snippet name="t/env" />', "", "```json", '{"token": "tcs_x"}', "```"];
  const failures = run(page, { "t/env.mjs": "console.log(JSON.stringify({ token: process.env.TOKEN }));" });
  assert.deepEqual(failures, []);
});

// A server in its own process, since runPage blocks this one: /ok is a 200, the rest 404.
const server = spawn(process.execPath, ["-e", `require("node:http").createServer((q, r) => { r.statusCode = q.url === "/ok" ? 200 : 404; r.end("{}"); }).listen(0, "127.0.0.1", function () { console.log(this.address().port); });`]);
const base = new Promise((resolve) => server.stdout.once("data", (d) => resolve(`http://127.0.0.1:${String(d).trim()}`)));
after(() => server.kill());
const hasRequests = spawnSync("python3", ["-c", "import requests"]).status === 0;

test("a shell step with no answer fails on a 4xx", async () => {
  const url = await base;
  assert.match(run(["```sh run", `curl -s ${url}/missing`, "```"]).join(), /exited 22/);
  assert.deepEqual(run(["```sh run", `curl -s ${url}/ok`, "```"]), []);
});

test("a 4xx inside $(...) fails the step too", async () => {
  const url = await base;
  assert.match(run(["```sh run", `X=$(curl -s ${url}/missing | cat)`, "export X", "```"]).join(), /exited 22/);
});

test("export X=$(...), which would hide a failure, is refused", async () => {
  const url = await base;
  for (const line of [`export X=$(curl -s ${url}/ok)`, `export X="$(curl -s ${url}/ok)"`, `export X=\`curl -s ${url}/ok\``, `declare -x X=$(curl -s ${url}/ok)`, `  local X=$(curl -s ${url}/ok)`]) {
    assert.match(run(["```sh run", line, "```"]).join(), /hides a failure/, line);
  }
  assert.deepEqual(run(["```sh run", `X=$(curl -s ${url}/ok)`, "export X", "```"]), []);
});

test("a Node step with no answer fails on a 4xx", async () => {
  const url = await base;
  const fetching = (path) => ({ "t/get.mjs": `const res = await fetch("${url}${path}");\nconsole.log(await res.text());` });
  const page = ['<Snippet name="t/get" />'];
  assert.match(run(page, fetching("/missing")).join(), /exited 1[\s\S]*404 from/);
  assert.deepEqual(run(page, fetching("/ok")), []);
});

test("a Python step with no answer fails on a 4xx", { skip: !hasRequests && "no requests module here" }, async () => {
  const url = await base;
  const getting = (path) => ({ "t/get.py": `import requests\nprint(requests.get("${url}${path}").text)` });
  const page = ['<Snippet name="t/get" />'];
  assert.match(run(page, getting("/missing")).join(), /exited 1[\s\S]*404/);
  assert.deepEqual(run(page, getting("/ok")), []);
});

test("a shell step with an answer is judged by the answer, not curl's exit code", () => {
  const page = ["```sh run", "echo '{\"status\": 401}'", "```", "", "```json", '{"status": 401}', "```"];
  assert.deepEqual(run(page), []);
});

test("the examples stack's public URL follows TACHYON_PORT, like its published port", () => {
  const compose = readFileSync(new URL("../tests/compose.yml", import.meta.url), "utf8");
  assert.match(compose, /TACHYON_PUBLIC_URL: http:\/\/localhost:\$\{TACHYON_PORT:-3000\}/);
});

test("a page's steps start in a fresh folder holding its own fixtures", () => {
  const fixtures = mkdtempSync(join(tmpdir(), "run-page-fixtures-"));
  mkdirSync(join(fixtures, "guides/photo"), { recursive: true });
  writeFileSync(join(fixtures, "guides/photo/harbour.jpg"), "bytes");
  const page = (p) => fileURLToPath(new URL(`../src/content/docs/${p}`, import.meta.url));
  const dir = pageDir(page("guides/photo.mdx"), fixtures);
  assert.equal(readFileSync(join(dir, "harbour.jpg"), "utf8"), "bytes");
  assert.notEqual(pageDir(page("guides/photo.mdx"), fixtures), dir);
  assert.throws(() => readFileSync(join(pageDir(page("guides/other.md"), fixtures), "harbour.jpg")));
});
