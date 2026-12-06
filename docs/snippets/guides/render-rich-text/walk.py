"""Renders a rich text value to HTML, with the callout block as an <aside>."""
import json
import os
import re
from html import escape

import requests

TAGS = {"paragraph": "p", "bulletList": "ul", "orderedList": "ol", "listItem": "li", "blockquote": "blockquote"}
MARKS = {"bold": "strong", "italic": "em", "underline": "u", "strike": "s", "code": "code"}
# The link kinds the server's own writer lets through.
SAFE = re.compile(r"(https?://|mailto:|tel:|#|/(?!/))", re.I)


def safe(url):
    return bool(SAFE.match(url)) and not re.search(r"[\s\\\x00-\x1f\x7f]", url)


def unrendered(what):
    """Shown where a node would otherwise vanish, so review catches a missing case."""
    return f'<div class="unrendered">Not rendered yet: {escape(what)}</div>'


def href(attrs):
    if attrs.get("href"):
        return attrs["href"] if safe(attrs["href"]) else None
    doc = attrs["doc"]
    value = doc["value"]
    # At depth 0, or for a document you can't read, value is a bare ID: no link.
    if doc["relationTo"] == "articles" and isinstance(value, dict) and value.get("slug"):
        return f"/blog/{value['slug']}"
    return None


def render(node):
    inner = "".join(render(child) for child in node.get("content", []))
    kind = node["type"]
    if kind == "text":
        html = escape(node["text"])
        for mark in node.get("marks", []):
            if mark["type"] == "link":
                to = href(mark["attrs"])
                if to:
                    html = f'<a href="{escape(to)}">{html}</a>'
            elif mark["type"] in MARKS:
                tag = MARKS[mark["type"]]
                html = f"<{tag}>{html}</{tag}>"
        return html
    if kind == "heading":
        level = min(6, max(1, int(node["attrs"].get("level") or 1)))
        return f"<h{level}>{inner}</h{level}>"
    if kind == "hardBreak":
        return "<br>"
    if kind == "horizontalRule":
        return "<hr>"
    if kind == "codeBlock":
        lang = (node.get("attrs") or {}).get("language")
        code = "".join(escape(t["text"]) for t in node.get("content", []))
        cls = f' class="language-{escape(lang)}"' if lang else ""
        return f"<pre><code{cls}>{code}</code></pre>"
    if kind == "block":
        if node["attrs"]["blockType"] != "callout":
            return unrendered(f"block {node['attrs']['blockType']}")
        fields = node["attrs"]["fields"]
        return f'<aside class="callout callout-{escape(fields.get("kind", "note"))}">{escape(fields.get("text", ""))}</aside>'
    if kind in TAGS:
        return f"<{TAGS[kind]}>{inner}</{TAGS[kind]}>"
    # doc, and anything else with contents: the contents, unwrapped. Without: say so.
    return inner if "content" in node or kind == "doc" else unrendered(kind)


res = requests.get(
    f"{os.environ['TACHYON_SERVER']}/api/articles",
    params={"where[slug][equals]": "clean-up", "select[body]": "true"},
    timeout=30,
)
res.raise_for_status()
article = res.json()["docs"][0]
print(json.dumps({"html": render(article["body"])}, indent=2))
