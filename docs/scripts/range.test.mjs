import { test } from "node:test";
import assert from "node:assert/strict";
import { withRange } from "../range.mjs";

const file = () => new Response("0123456789", { headers: { "Content-Type": "video/mp4", ETag: '"x"' } });
const ask = (range, method = "GET") => new Request("https://docs.tachyoncms.com/media/video/a.mp4", { method, headers: range ? { Range: range } : {} });

test("a range comes back as a 206 with just those bytes", async () => {
  const res = await withRange(ask("bytes=2-5"), file());
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("Content-Range"), "bytes 2-5/10");
  assert.equal(res.headers.get("Content-Length"), "4");
  assert.equal(res.headers.get("Content-Type"), "video/mp4");
  assert.equal(res.headers.get("ETag"), '"x"');
  assert.equal(await res.text(), "2345");
});

test("open-ended and suffix ranges, and an end past the file, are trimmed to it", async () => {
  assert.equal(await (await withRange(ask("bytes=7-"), file())).text(), "789");
  assert.equal(await (await withRange(ask("bytes=-3"), file())).text(), "789");
  assert.equal((await withRange(ask("bytes=8-100"), file())).headers.get("Content-Range"), "bytes 8-9/10");
});

test("a range that starts past the end is a 416", async () => {
  const res = await withRange(ask("bytes=10-"), file());
  assert.equal(res.status, 416);
  assert.equal(res.headers.get("Content-Range"), "bytes */10");
});

test("no range, a range it can't read, or a miss passes through untouched", async () => {
  for (const r of [undefined, "bytes=1-2,4-5", "items=0-1", "bytes=-"]) {
    const res = file();
    assert.equal(await withRange(ask(r), res), res, String(r));
  }
  const miss = new Response("nope", { status: 404 });
  assert.equal(await withRange(ask("bytes=0-1"), miss), miss);
});

test("HEAD gets the headers of the range and no body", async () => {
  const res = await withRange(ask("bytes=0-1", "HEAD"), file());
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("Content-Length"), "2");
  assert.equal(await res.text(), "");
});
