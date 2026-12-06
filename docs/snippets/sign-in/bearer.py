import json
import requests

res = requests.post(
    "http://localhost:3000/api/auth/login",
    json={"email": "you@example.com", "password": "a long passphrase you will remember", "bearer": True},
)
print(json.dumps(res.json(), indent=2))
