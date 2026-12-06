// Renders a rich text value to HTML, with the callout block as an <aside>.
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tags = { paragraph: 'p', bulletList: 'ul', orderedList: 'ol', listItem: 'li', blockquote: 'blockquote' };
const marks = { bold: 'strong', italic: 'em', underline: 'u', strike: 's', code: 'code' };
// The link kinds the server's own writer lets through.
const safe = (url) => /^(https?:\/\/|mailto:|tel:|#|\/(?!\/))/i.test(url) && !/[\s\\\x00-\x1f\x7f]/.test(url);
// Shown where a node would otherwise vanish, so review catches a missing case.
const unrendered = (what) => `<div class="unrendered">Not rendered yet: ${esc(what)}</div>`;

function href({ attrs }) {
  if (attrs.href) return safe(attrs.href) ? attrs.href : null;
  const { relationTo, value } = attrs.doc;
  // At depth 0, or for a document you can't read, value is a bare ID: no link.
  return relationTo === 'articles' && value?.slug ? `/blog/${value.slug}` : null;
}

function render(node) {
  const inner = () => (node.content ?? []).map(render).join('');
  switch (node.type) {
    case 'text': {
      let html = esc(node.text);
      for (const mark of node.marks ?? []) {
        if (mark.type === 'link') {
          const to = href(mark);
          if (to) html = `<a href="${esc(to)}">${html}</a>`;
        } else if (marks[mark.type]) {
          html = `<${marks[mark.type]}>${html}</${marks[mark.type]}>`;
        }
      }
      return html;
    }
    case 'heading': {
      const level = Math.min(6, Math.max(1, node.attrs.level | 0));
      return `<h${level}>${inner()}</h${level}>`;
    }
    case 'hardBreak':
      return '<br>';
    case 'horizontalRule':
      return '<hr>';
    case 'codeBlock': {
      const lang = node.attrs?.language;
      const code = (node.content ?? []).map((t) => esc(t.text)).join('');
      return `<pre><code${lang ? ` class="language-${esc(lang)}"` : ''}>${code}</code></pre>`;
    }
    case 'block': {
      if (node.attrs.blockType !== 'callout') return unrendered(`block ${node.attrs.blockType}`);
      const { kind = 'note', text = '' } = node.attrs.fields;
      return `<aside class="callout callout-${esc(kind)}">${esc(text)}</aside>`;
    }
    default:
      if (tags[node.type]) return `<${tags[node.type]}>${inner()}</${tags[node.type]}>`;
      // doc, and anything else with contents: the contents, unwrapped. Without: say so.
      return node.content || node.type === 'doc' ? inner() : unrendered(node.type);
  }
}

const url = new URL('/api/articles', process.env.TACHYON_SERVER);
url.search = 'where[slug][equals]=clean-up&select[body]=true';
const res = await fetch(url);
if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
const [article] = (await res.json()).docs;
console.log(JSON.stringify({ html: render(article.body) }, null, 2));
