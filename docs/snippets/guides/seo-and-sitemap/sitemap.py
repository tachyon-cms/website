"""Writes sitemap.xml from every page and post that isn't marked noIndex."""
import json
import os
from urllib.parse import quote

import requests

SITE = "https://www.example.com"
SECTIONS = [("pages", "/{slug}"), ("posts", "/blog/{slug}")]


def walk(collection):
    after = None
    while True:
        params = {
            "limit": 100,
            "select[slug]": "true",
            "select[updatedAt]": "true",
            "where[seo.noIndex][not_equals]": "true",
        }
        if after:
            params["after"] = after
        res = requests.get(f"{os.environ['TACHYON_SERVER']}/api/{collection}", params=params, timeout=30)
        res.raise_for_status()
        page = res.json()
        yield from page["docs"]
        after = page.get("nextCursor")
        if not after:
            break


entries = []
for collection, path in SECTIONS:
    for doc in walk(collection):
        # A slug can hold any letter, café's é included: percent-encode it for the URL.
        loc = SITE + path.format(slug=quote(doc["slug"], safe=""))
        entries.append({"loc": loc, "lastmod": doc["updatedAt"]})
# Encoded slugs and timestamps hold nothing XML needs escaped.
with open("sitemap.xml", "w", encoding="utf-8") as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n')
    f.write('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
    for e in entries:
        f.write(f"  <url><loc>{e['loc']}</loc><lastmod>{e['lastmod']}</lastmod></url>\n")
    f.write("</urlset>\n")
print(json.dumps({"written": "sitemap.xml", "entries": entries}, indent=2))
