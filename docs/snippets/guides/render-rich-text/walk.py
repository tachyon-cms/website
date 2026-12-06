"""Renders a rich text value to HTML, with the callout block as an <aside>."""
import json
import os
from html import escape

import requests

TAGS = {"paragraph": "p", "bulletList": "ul", "orderedList": "ol", "listItem": "li", "blockquote": "blockquote"}
MARKS = {"bold": "strong", "italic": "em", "underline": "u", "strike": "s", "code": "code"}


def href(attrs):
    if attrs.get("href"):
        return attrs["href"]  # checked by the server when it was saved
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
        return f"<h{node['attrs']['level']}>{inner}</h{node['attrs']['level']}>"
    if kind == "block":
        if node["attrs"]["blockType"] != "callout":
            return ""
        fields = node["attrs"]["fields"]
        return f'<aside class="callout callout-{escape(fields.get("kind", "note"))}">{escape(fields.get("text", ""))}</aside>'
    # doc, and anything this doesn't know: its contents, unwrapped.
    return f"<{TAGS[kind]}>{inner}</{TAGS[kind]}>" if kind in TAGS else inner


res = requests.get(
    f"{os.environ['TACHYON_SERVER']}/api/articles",
    params={"where[slug][equals]": "clean-up", "select[body]": "true"},
    timeout=30,
)
res.raise_for_status()
article = res.json()["docs"][0]
print(json.dumps({"html": render(article["body"])}, indent=2))
