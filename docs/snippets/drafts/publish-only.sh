curl -s -X POST "$TACHYON_SERVER/api/posts/$TIDES/publish" \
  -H "authorization: Bearer $TACHYON_API_KEY" \
  -H 'content-type: application/json' \
  -d '{"onlyFields": ["title"]}'
