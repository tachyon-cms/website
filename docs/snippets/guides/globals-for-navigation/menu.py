import json
import os

import requests


def links(site):
    """The menu as links: a page's slug where the item links a page, its url otherwise."""
    out = []
    for item in site.get("menu") or []:
        page = item.get("page")
        # A page this reader can't see, or an unpublished one, comes back as a bare ID.
        href = f"/{page['slug']}" if isinstance(page, dict) else item.get("url")
        if href:
            out.append({"label": item["label"], "href": href})
    return out


res = requests.get(
    f"{os.environ['TACHYON_SERVER']}/api/globals/site",
    params={"populate[pages][slug]": "true"},
    timeout=30,
)
res.raise_for_status()
print(json.dumps({"menu": links(res.json())}, indent=2, ensure_ascii=False))
