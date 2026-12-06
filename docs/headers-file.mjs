// Reads a Cloudflare _headers file and applies it to a response, the way Cloudflare
// does for static assets: every rule whose path matches, in file order, with
// "! Name" dropping a header and a repeated header joined with a comma. The docs
// Worker (worker.js) runs before its assets, and Cloudflare skips _headers for
// whatever a Worker returns, so it applies them itself.

/** [[pattern, [[name, value | null]]]] from the file's text. A null value drops the header. */
export function parseHeaders(text) {
  const rules = [];
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      rules.push([line.trim(), []]);
      continue;
    }
    const rule = rules.at(-1);
    if (!rule) throw new Error(`_headers: a header before any path: ${line}`);
    const t = line.trim();
    if (t.startsWith("!")) rule[1].push([t.slice(1).trim(), null]);
    else {
      const at = t.indexOf(":");
      rule[1].push([t.slice(0, at).trim(), t.slice(at + 1).trim()]);
    }
  }
  return rules.map(([pattern, headers]) => [matcher(pattern), headers]);
}

// "*" matches anything, ":name" one path segment; everything else is literal.
function matcher(pattern) {
  const re = pattern
    .split(/(\*|:[A-Za-z]\w*)/)
    .map((part) => (part === "*" ? ".*" : part.startsWith(":") ? "[^/]+" : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("");
  return new RegExp(`^${re}$`);
}

/** Sets the headers every matching rule gives path on a Headers object, over what was there. */
export function applyHeaders(rules, path, headers) {
  const set = new Map();
  const dropped = new Set();
  for (const [match, lines] of rules) {
    if (!match.test(path)) continue;
    for (const [name, value] of lines) {
      const key = name.toLowerCase();
      if (value === null) {
        set.delete(key);
        dropped.add(key);
      } else set.set(key, set.has(key) ? `${set.get(key)}, ${value}` : value);
    }
  }
  for (const key of dropped) if (!set.has(key)) headers.delete(key);
  for (const [key, value] of set) headers.set(key, value);
  return headers;
}
