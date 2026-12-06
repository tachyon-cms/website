import json
import os
import re

import requests

SHARED = {"posts"}  # the collections your shareUrl is used for
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.I)


def read_shared(collection, doc_id, token):
    """Your /preview/shared route, given what the reviewer's browser sent it. Build this
    request yourself: never forward the visitor's own headers."""
    # Whatever the browser sent goes into a URL: only known collections, only real IDs.
    if collection not in SHARED or not UUID.fullmatch(doc_id or "") or not (token or "").startswith("tcl_"):
        return None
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
