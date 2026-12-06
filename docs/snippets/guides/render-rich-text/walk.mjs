// Renders a rich text value to HTML, with the callout block as an <aside>.
const esc = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tags = { paragraph: 'p', bulletList: 'ul', orderedList: 'ol', listItem: 'li', blockquote: 'blockquote' };
const marks = { bold: 'strong', italic: 'em', underline: 'u', strike: 's', code: 'code' };

function href({ attrs }) {
  if (attrs.href) return attrs.href; // checked by the server when it was saved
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
    case 'heading':
      return `<h${node.attrs.level}>${inner()}</h${node.attrs.level}>`;
    case 'block': {
      if (node.attrs.blockType !== 'callout') return '';
      const { kind = 'note', text = '' } = node.attrs.fields;
      return `<aside class="callout callout-${esc(kind)}">${esc(text)}</aside>`;
    }
    default:
      // doc, and anything this doesn't know: its contents, unwrapped.
      return tags[node.type] ? `<${tags[node.type]}>${inner()}</${tags[node.type]}>` : inner();
  }
}

const url = new URL('/api/articles', process.env.TACHYON_SERVER);
url.search = 'where[slug][equals]=clean-up&select[body]=true';
const res = await fetch(url);
if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
const [article] = (await res.json()).docs;
console.log(JSON.stringify({ html: render(article.body) }, null, 2));
