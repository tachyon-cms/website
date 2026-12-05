// security.txt must not go stale: RFC 9116 says to ignore one past its Expires. This
// fails a month ahead, so there's time to set a new date (at most a year out).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const hosts = { public: "tachyoncms.com", "docs/public": "docs.tachyoncms.com" };
for (const [dir, host] of Object.entries(hosts)) {
  test(`${dir}/.well-known/security.txt is current and names its own host`, () => {
    const txt = readFileSync(new URL(`../${dir}/.well-known/security.txt`, import.meta.url), "utf8");
    const expires = new Date(txt.match(/^Expires: (.+)$/m)[1]);
    const month = 30 * 24 * 3600 * 1000;
    assert.ok(expires - Date.now() > month, `Expires ${expires.toISOString()} is less than a month away`);
    assert.ok(expires - Date.now() < 13 * month, "Expires is more than a year away");
    assert.match(txt, /^Contact: mailto:security@tachyoncms\.com$/m);
    assert.ok(txt.split("\n").includes(`Canonical: https://${host}/.well-known/security.txt`), "Canonical names this host");
  });
}
