import json
import os

import requests

res = requests.get(
    f"{os.environ['TACHYON_SERVER']}/api/posts",
    params={
        "limit": 2,
        "select[title]": "true",
        "select[slug]": "true",
        "select[author]": "true",
        "populate[authors][name]": "true",
    },
    headers={"authorization": f"Bearer {os.environ['TACHYON_API_KEY']}"},
    timeout=30,
)
res.raise_for_status()
print(json.dumps(res.json(), indent=2))
