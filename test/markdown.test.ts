import { describe, expect, it } from 'vitest';
import { negotiate } from '../server/markdown';

/** Stands in for the site's files: a page and its Markdown copy, each with a header. */
function assets(files: Record<string, string>) {
  const asked: string[] = [];
  const ASSETS = {
    fetch: async (input: RequestInfo | URL) => {
      const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
      asked.push(path);
      const body = files[path];
      return body === undefined
        ? new Response('missing', { status: 404 })
        : new Response(body, { headers: { 'Content-Type': path.endsWith('.md') ? 'text/markdown' : 'text/html', 'X-From-Headers': 'yes' } });
    },
  } as unknown as Fetcher;
  return { env: { ASSETS }, asked };
}

const get = (path: string, accept?: string, method = 'GET') =>
  new Request(`https://tachyoncms.com${path}`, { method, headers: accept ? { Accept: accept } : {} });

describe('negotiate', () => {
  const files = { '/blog/hello': '<p>Hi</p>', '/blog/hello.md': '# Hi' };

  it('gives the Markdown copy to a request that ranks it above HTML', async () => {
    const { env } = assets(files);
    const res = await negotiate(get('/blog/hello', 'text/markdown, text/html;q=0.5'), env);
    expect(await res.text()).toBe('# Hi');
    expect(res.headers.get('Content-Type')).toBe('text/markdown');
    expect(res.headers.get('X-From-Headers')).toBe('yes');
    expect(res.headers.get('Vary')).toBe('Accept');
  });

  it('gives a browser the page, which varies by Accept too', async () => {
    const { env, asked } = assets(files);
    const res = await negotiate(get('/blog/hello', 'text/html,application/xhtml+xml,*/*;q=0.8'), env);
    expect(await res.text()).toBe('<p>Hi</p>');
    expect(res.headers.get('Vary')).toBe('Accept');
    expect(asked).toEqual(['/blog/hello']);
  });

  it('falls back to the page when there is no Markdown copy, or for another method', async () => {
    const { env } = assets({ '/blog/draft': '<p>Draft</p>' });
    expect(await (await negotiate(get('/blog/draft', 'text/markdown'), env)).text()).toBe('<p>Draft</p>');
    const post = assets(files);
    expect(await (await negotiate(get('/blog/hello', 'text/markdown', 'POST'), post.env)).text()).toBe('<p>Hi</p>');
    expect(post.asked).toEqual(['/blog/hello']);
  });

  it('keeps a missing page missing', async () => {
    const { env } = assets(files);
    expect((await negotiate(get('/blog/nope', 'text/markdown'), env)).status).toBe(404);
  });
});
