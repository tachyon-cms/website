// Content negotiation for a page with a Markdown copy at its URL plus .md, shared by the
// docs Worker and the site's Pages Functions.

/** True when the Accept header ranks text/markdown above text/html. */
export function wantsMarkdown(accept = "") {
  const q = (type) => {
    let best = -1;
    for (const part of accept.split(",")) {
      const [range, ...params] = part.trim().toLowerCase().split(";");
      if (range !== type && range !== `${type.split("/")[0]}/*` && range !== "*/*") continue;
      const exact = range === type ? 1 : 0;
      const qv = Number(params.find((p) => p.trim().startsWith("q="))?.split("=")[1] ?? 1);
      // An exact match counts ahead of a wildcard at the same q.
      best = Math.max(best, qv + exact / 1000);
    }
    return best;
  };
  const md = q("text/markdown");
  return md > 0 && md > q("text/html");
}

/** The .md file for a page path: / is /index.md, /install is /install.md. */
export const markdownPath = (path) => `${path === "/" ? "/index" : path.replace(/\/$/, "")}.md`;
