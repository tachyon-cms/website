// Runs in front of the docs' static assets (wrangler.jsonc: run_worker_first). It does
// what the assets can't do on their own:
//
// - A request that asks for text/markdown gets the page as Markdown, the same file
//   that sits at the page's URL plus .md.
// - Workers assets answer a trailing slash, or /index.html, with a 307 to the clean
//   URL. Those moves are permanent, so they go out as 308s.
// - HTML says it's UTF-8, and each page names its Markdown copy in a Link header.
// - Cloudflare doesn't apply _headers to what a Worker returns, so the Worker applies
//   them (the security headers and the CSP among them), plus a cross-origin
//   embedder policy the site can't share.
import headersText from "./dist/_headers";
import { applyHeaders, parseHeaders } from "./headers-file.mjs";

const rules = parseHeaders(headersText);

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

const isPage = (path) => !/\.[a-z0-9]+$/i.test(path);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    let res;
    if (isPage(path) && wantsMarkdown(request.headers.get("Accept") ?? "")) {
      const md = await env.ASSETS.fetch(new URL(markdownPath(path), url), { method: request.method });
      if (md.ok) res = md;
    }
    res ??= await env.ASSETS.fetch(request);
    if (res.status === 307) res = new Response(null, { status: 308, headers: res.headers });

    const out = new Response(res.body, res);
    applyHeaders(rules, path, out.headers);
    // The docs embed nothing from another origin, so they can refuse anything that
    // hasn't opted in. The site can't yet: its signup form embeds Turnstile.
    out.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    const type = out.headers.get("Content-Type") ?? "";
    if (/^text\/(html|markdown|plain)\b/.test(type) && !/charset/i.test(type)) out.headers.set("Content-Type", `${type}; charset=utf-8`);
    if (isPage(path) && res.ok) {
      out.headers.append("Vary", "Accept");
      out.headers.append("Link", `<${markdownPath(path)}>; rel="alternate"; type="text/markdown"`);
    } else if (path.endsWith(".md") && res.ok) {
      // The HTML page is the one to index; this is a copy of it.
      const page = path === "/index.md" ? "/" : path.slice(0, -3);
      out.headers.append("Link", `<https://docs.tachyoncms.com${page}>; rel="canonical"`);
    }
    return out;
  },
};
