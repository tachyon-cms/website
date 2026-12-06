"""A <picture> for a post's cover: AVIF, then WebP, then the original's own type."""
import json
import os
from html import escape

import requests

# Sizes with the original's shape only: a cropped thumbnail would show the wrong picture.
SAME_SHAPE = ["card", "hero"]


def srcset(files):
    return ", ".join(f"{f['url']} {f['width']}w" for f in files)


def picture(image, sizes):
    # A size bigger than the image isn't made, and one still being made is null: skip both.
    made = [s for s in ((image.get("sizes") or {}).get(name) for name in SAME_SHAPE) if s and s.get("url")]
    sources = ""
    for fmt in ["avif", "webp"]:
        files = [f for f in ((s.get("formats") or {}).get(fmt) for s in made) if f and f.get("url")]
        if files:
            sources += f'<source type="{files[0]["mimeType"]}" srcset="{escape(srcset(files))}" sizes="{sizes}">'
    fallback = made + [image]  # the original is the widest of its own type
    return (
        f"<picture>{sources}"
        f'<img src="{escape(image["url"])}" srcset="{escape(srcset(fallback))}" sizes="{sizes}"'
        f' width="{image["width"]}" height="{image["height"]}" alt="{escape(image.get("alt") or "")}"'
        ' loading="lazy" decoding="async"></picture>'
    )


res = requests.get(
    f"{os.environ['TACHYON_SERVER']}/api/posts",
    params={"where[slug][equals]": "harbour-at-dawn", "select[cover]": "true"},
    timeout=30,
)
res.raise_for_status()
post = res.json()["docs"][0]
print(json.dumps({"html": picture(post["cover"], "(max-width: 800px) 100vw, 800px")}, indent=2))
