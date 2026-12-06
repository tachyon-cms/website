import json
import os

import requests


def read_shared(collection, doc_id, token):
    """Your server, given the token a reviewer's browser sent it. Build this request
    yourself: never forward the visitor's own headers."""
    res = requests.get(
        f"{os.environ['TACHYON_SERVER']}/api/{collection}/{doc_id}",
        params={"draft": "true"},
        headers={"authorization": f"Bearer {token}", "tachyon-share": "1"},
        timeout=30,
    )
    if res.status_code in (401, 404):
        return None  # ended, revoked, or not this document
    res.raise_for_status()
    return res.json()


print(json.dumps(read_shared("posts", os.environ["POST"], os.environ["SHARE_TOKEN"]), indent=2))
