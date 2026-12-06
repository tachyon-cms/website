import json
import os

import requests

res = requests.get(
    f"{os.environ['TACHYON_SERVER']}/api/globals/site",
    params={"populate[pages][slug]": "true"},
    timeout=30,
)
res.raise_for_status()
print(json.dumps(res.json(), indent=2, ensure_ascii=False))
