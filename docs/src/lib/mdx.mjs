// A page's source as plain Markdown, for its .md copy and llms-full.txt: what an MDX
// page shows through components comes out as text a reader or a model can follow.
//
// - import lines go;
// - <Snippet name="..." /> becomes one labelled code block per client;
// - <Tabs> and <TabItem label="..."> become the label in bold, then the tab's content;
// - <Video slug="..." title="..." /> becomes a link to the video and its captions;
// - a diagram's Markdown image points at the built SVG, not the source folder;
// - ```sh run, which marks a block run-page.mjs runs, is plain ```sh.
//
// Fenced code is left alone, apart from that fence line.

/**
 * @param {string} body  the page source after its front matter
 * @param {{
 *   mdx: boolean,
 *   snippet: (name: string) => { label: string, lang: string, code: string }[],
 *   diagram: (name: string) => string | undefined,
 * }} with
 */
export function flatten(body, { mdx, snippet, diagram }) {
  const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
  const prose = (text) => {
    let out = text.replace(/\]\((?:\.\.\/)+assets\/diagrams\/([\w-]+)\.svg\)/g, (whole, name) => {
      const url = diagram(name);
      if (!url) throw new Error(`mdx: no built diagram ${name}.svg`);
      return `](${url})`;
    });
    if (!mdx) return out;
    // Snippets go in after the checks below, which are for the page's prose, not its code.
    const code = [];
    out = out
      .replace(/^import\s.+?from\s+['"][^'"]+['"];?[ \t]*$/gm, "")
      .replace(/^[ \t]*<Snippet\b[^>]*\/>[ \t]*$/gm, (tag) => {
        code.push(
          snippet(attr(tag, "name"))
            .map((v) => `**${v.label}**\n\n\`\`\`${v.lang}\n${v.code}\n\`\`\``)
            .join("\n\n"),
        );
        return `\0${code.length - 1}\0`;
      })
      .replace(/^[ \t]*<Video\b[^>]*\/>[ \t]*$/gm, (tag) => {
        const slug = attr(tag, "slug");
        const youtube = attr(tag, "youtube");
        return `[Video: ${attr(tag, "title")}](/media/video/${slug}.mp4) ([captions](/media/video/${slug}.vtt)${youtube ? `, [on YouTube](${youtube})` : ""})`;
      })
      .replace(/^[ \t]*<\/?Tabs\b[^>]*>[ \t]*$/gm, "")
      .replace(/^[ \t]*<TabItem\b[^>]*>[ \t]*$/gm, (tag) => `**${attr(tag, "label")}**`)
      .replace(/^[ \t]*<\/TabItem>[ \t]*$/gm, "");
    // Anything JSX left after that would reach the Markdown copy as source: a component
    // the flattener doesn't know, one written inline, or a {expression}, on its own line
    // or in a sentence. Inline code is skipped, since a page about the components names
    // them in backticks. A code span closes only on a run of as many backticks as opened
    // it, so a stray backtick is text and can't swallow what follows it.
    const bare = out.replace(/(?<!`)(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g, "");
    const left = bare.match(/<\/?([A-Z][\w.]*)/);
    if (left) throw new Error(`mdx: <${left[1]}> must sit on lines of its own, and be one mdx.mjs knows, to come out as Markdown`);
    // An escaped \{ is MDX's literal brace.
    const expr = bare.match(/(?<!\\)\{[^\n]*/);
    if (expr) throw new Error(`mdx: the expression ${expr[0].trim()} can't come out as Markdown`);
    return out.replace(/\0(\d+)\0/g, (_, n) => code[n]).replace(/\n{3,}/g, "\n\n");
  };
  // Fenced blocks (``` or ~~~, to the matching fence) stay as they are.
  // Indented ones too, as inside a list item.
  const parts = body.split(/(^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\2[^\n]*$)/m);
  let out = "";
  for (let i = 0; i < parts.length; i++) {
    if (i % 3 === 1) out += parts[i].replace(/^([ \t]*(?:`{3,}|~{3,})sh) run\b/, "$1");
    else if (i % 3 === 0) out += prose(parts[i]);
  }
  return out.trim();
}
