import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { missing, normalise, runnablePages, steps } from "./run-page.mjs";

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

test("a page's steps are its sh run blocks and snippets, each with the json block straight after it", () => {
  const found = steps(page).map(({ kind, line, expect, name }) => ({ kind, line, expect, name }));
  assert.deepEqual(found, [
    { kind: "code", line: 1, expect: undefined, name: undefined },
    { kind: "snippet", line: 9, expect: '{"token": "tcs_…"}', name: "sign-in/bearer" },
    // The json block after the prose is the next code block, so it's the answer.
    { kind: "code", line: 15, expect: '{"not": "its answer"}', name: undefined },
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
    { id: "<uuid>", exp: "<time>", token: "<token>", key: "<token>", n: 3, list: ["<time>", "plain"] },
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
