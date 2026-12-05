// Makes a page's own links absolute, for copies read away from the page: the feed,
// llms-full.txt and the docs' Markdown copies. Shared by the site and the docs.

const attr = /\b(href|src|srcset)="([^"]*)"/g;

/** Every href, src and srcset candidate in HTML that starts with one "/", resolved against site. */
export function absoluteHtml(html, site) {
  const fix = (url) => (url.startsWith("/") && !url.startsWith("//") ? site + url : url);
  return html.replace(attr, (_, name, value) => {
    if (name !== "srcset") return `${name}="${fix(value)}"`;
    const candidates = value.split(",").map((c) => {
      const [url, ...descriptor] = c.trim().split(/\s+/);
      return [fix(url), ...descriptor].join(" ");
    });
    return `${name}="${candidates.join(", ")}"`;
  });
}

/**
 * Markdown with its site links made absolute: [text](/path) and any raw HTML href, src
 * or srcset. Fenced code blocks and inline code spans are left as they are, since a
 * link written inside them is an example, not a link.
 */
export function absoluteMarkdown(md, site) {
  const prose = (text) =>
    absoluteHtml(
      text.replace(/\]\(\/(?!\/)/g, `](${site}/`),
      site,
    );
  // Split off fenced blocks (``` or ~~~, at the start of a line, to the matching fence).
  const parts = md.split(/(^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\2[^\n]*$)/m);
  let out = "";
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (i % 3 === 1) out += part; // a fenced block
    else if (i % 3 === 2) continue; // the fence marker the split captured
    else {
      // Inline code: a run of backticks to the next run of the same length, within one
      // paragraph. A stray backtick never reaches past a blank line.
      out += part
        .split(/(`+)((?:(?!\n[ \t]*\n)[\s\S])*?)(\1)/)
        .map((s, j) => (j % 4 === 0 ? prose(s) : s))
        .join("");
    }
  }
  return out;
}
