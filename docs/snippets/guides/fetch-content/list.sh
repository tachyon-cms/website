curl -g "$TACHYON_SERVER/api/posts?limit=2&select[title]=true&select[slug]=true&select[author]=true&populate[authors][name]=true" \
  -H "authorization: Bearer $TACHYON_API_KEY"
