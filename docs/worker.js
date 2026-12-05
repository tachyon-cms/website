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

const isDocsLink = (part) => /^<https:\/\/docs\.tachyoncms\.com\/?>/.test(part) && /rel="service-doc"/.test(part);

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  let res;
  let markdown = false;
  if (isPage(path) && wantsMarkdown(request.headers.get("Accept") ?? "")) {
    // The request's own headers go along, so If-None-Match can come back as a 304.
    const md = await env.ASSETS.fetch(new Request(new URL(markdownPath(path), url), request));
    if (md.ok || md.status === 304) [res, markdown] = [md, true];
  }
  res ??= await env.ASSETS.fetch(request);
  if (res.status === 307) res = new Response(null, { status: 308, headers: res.headers });
  // not_found_handling is "none", so every miss, /_astro/* and /pagefind/* included,
  // comes here and gets the 404 page with a 404 status.
  if (res.status === 404) {
    const page = await env.ASSETS.fetch(new URL("/404", url));
    res = new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers: page.headers });
  }

  const out = new Response(res.body, res);
  applyHeaders(rules, path, out.headers);
  // A miss is never cached, so a hashed file that's missing for a moment, mid-deploy,
  // isn't remembered as missing for the year /_astro/* would otherwise get.
  if (out.status === 404) out.headers.set("Cache-Control", "no-store");
  // The docs embed nothing from another origin, so they can refuse anything that
  // hasn't opted in. The site can't yet: its signup form embeds Turnstile.
  out.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  const type = out.headers.get("Content-Type") ?? "";
  if (/^text\/(html|markdown|plain)\b/.test(type) && !/charset/i.test(type)) out.headers.set("Content-Type", `${type}; charset=utf-8`);

  // headers.base names the docs as the site's service-doc; the docs needn't name themselves.
  const link = out.headers.get("Link");
  if (link) {
    const kept = link.split(/,\s*(?=<)/).filter((part) => !isDocsLink(part));
    if (kept.length) out.headers.set("Link", kept.join(", "));
    else out.headers.delete("Link");
  }
  const page = path.endsWith(".md") ? (path === "/index.md" ? "/" : path.slice(0, -3)) : path;
  if (markdown || (path.endsWith(".md") && res.ok)) {
    // The HTML page is the one to index; this is a copy of it.
    out.headers.append("Link", `<https://docs.tachyoncms.com${page}>; rel="canonical"`);
  } else if (isPage(path) && res.ok && path !== "/404") {
    out.headers.append("Link", `<${markdownPath(path)}>; rel="alternate"; type="text/markdown"`);
  }
  if (isPage(path)) out.headers.append("Vary", "Accept");
  return out;
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (err) {
      // Better the plain assets than an error page on every docs URL.
      console.error("docs worker:", err);
      return env.ASSETS.fetch(request);
    }
  },
};
