curl -g "$TACHYON_SERVER/api/posts/$POST?draft=true" \
  -H "authorization: Bearer $SHARE_TOKEN" \
  -H 'tachyon-share: 1'
