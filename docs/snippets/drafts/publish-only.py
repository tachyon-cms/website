import json
import os
import sys

import requests

# Publishes the title, and only if nothing else in the draft has moved on.
res = requests.post(
    f"{os.environ['TACHYON_SERVER']}/api/posts/{os.environ['TIDES']}/publish",
    json={"onlyFields": ["title"]},
    headers={"authorization": f"Bearer {os.environ['TACHYON_API_KEY']}"},
    timeout=30,
)
body = res.json()
# A 409 with code "outside" names the fields that held it back; a person should look.
if res.status_code == 409 and body.get("code") == "outside":
    print(f"not published: {', '.join(body['fields'])} changed too", file=sys.stderr)
else:
    res.raise_for_status()
print(json.dumps(body, indent=2))
