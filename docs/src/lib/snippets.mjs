// Runnable examples live in docs/snippets/<page>/<name>.<ext>, one file per client.
// <Snippet name="<page>/<name>" /> shows them as synced tabs (Snippet.astro), the
// Markdown copy flattens them (mdx.mjs), and run-page.mjs runs every one.

/** The clients a snippet can come in, in tab order. The labels are the sync key's values. */
export const CLIENTS = [
  { ext: "sh", label: "curl", lang: "sh", run: ["bash", "-e"] },
  { ext: "mjs", label: "JavaScript", lang: "js", run: ["node"] },
  { ext: "py", label: "Python", lang: "py", run: ["python3"] },
];

/**
 * The variants of one snippet, in tab order, from a map of file path to source such as
 * import.meta.glob returns. Throws if there are none, so a typo fails the build.
 * @param {string} name  "<page>/<name>"
 * @param {Record<string, string>} files
 */
export function variants(name, files) {
  const found = CLIENTS.flatMap((c) => {
    const key = Object.keys(files).find((k) => k.endsWith(`/snippets/${name}.${c.ext}`));
    return key ? [{ ...c, code: files[key].trimEnd() }] : [];
  });
  if (!found.length) throw new Error(`no snippet docs/snippets/${name}.{${CLIENTS.map((c) => c.ext).join(",")}}`);
  return found;
}
