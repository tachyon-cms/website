import { markdownPath, wantsMarkdown } from '../docs/negotiate.mjs';

/** The binding a Pages Function reads the site's own files through. */
export type Assets = { ASSETS: Fetcher };

/**
 * A page with a Markdown copy at its URL plus .md: that copy for a GET or HEAD that ranks
 * text/markdown above text/html, else the page. Both come through `ASSETS`, which applies
 * `_headers` (a Function's own response wouldn't get them), and both say they vary by
 * Accept, so a cache keeps them apart.
 */
export async function negotiate(request: Request, env: Assets): Promise<Response> {
  const url = new URL(request.url);
  let res: Response | undefined;
  if ((request.method === 'GET' || request.method === 'HEAD') && wantsMarkdown(request.headers.get('Accept') ?? '')) {
    const md = await env.ASSETS.fetch(new Request(new URL(markdownPath(url.pathname), url), request));
    if (md.ok || md.status === 304) res = md;
  }
  res ??= await env.ASSETS.fetch(request);
  const out = new Response(res.body, res);
  out.headers.append('Vary', 'Accept');
  return out;
}
