import json
import os

import requests


def read_draft(slug):
    """Your preview route calls this, once it has checked the visitor may preview."""
    res = requests.get(
        f"{os.environ['TACHYON_SERVER']}/api/posts",
        params={
            "where[slug][equals]": slug,
            "draft": "true",
            "select[title]": "true",
            "select[status]": "true",
        },
        headers={"authorization": f"Bearer {os.environ['TACHYON_PREVIEW_KEY']}"},
        timeout=30,
    )
    res.raise_for_status()
    return res.json()


print(json.dumps(read_draft("winter-hours"), indent=2))
