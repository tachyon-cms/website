import json
import os

import requests


def all_posts(select):
    """Every post, 100 at a time, following nextCursor until there's no next page."""
    after = None
    while True:
        params = {"limit": 100, **select}
        if after:
            params["after"] = after
        res = requests.get(
            f"{os.environ['TACHYON_SERVER']}/api/posts",
            params=params,
            headers={"authorization": f"Bearer {os.environ['TACHYON_API_KEY']}"},
            timeout=30,
        )
        res.raise_for_status()
        page = res.json()
        yield from page["docs"]
        after = page.get("nextCursor")
        if not after:
            break


slugs = [post["slug"] for post in all_posts({"select[slug]": "true"})]
print(json.dumps({"count": len(slugs), "first": slugs[0], "last": slugs[-1]}, indent=2))
