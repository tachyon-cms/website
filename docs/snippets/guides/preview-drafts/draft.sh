curl -g "$TACHYON_SERVER/api/posts?where[slug][equals]=winter-hours&draft=true&select[title]=true&select[status]=true" \
  -H "authorization: Bearer $TACHYON_PREVIEW_KEY"
