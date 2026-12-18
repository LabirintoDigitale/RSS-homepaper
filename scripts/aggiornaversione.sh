#!/usr/bin/env bash
# Release di RSS-homepaper, lanciata a mano invece del workflow GitHub.
# Versione da CARD_VERSION in rss-news-paper.js. Note: .github/release-notes/v<versione>.md se esiste, altrimenti generate da GitHub.
set -euo pipefail
cd "$(dirname "$0")/.."
DRY_RUN="${DRY_RUN:-0}"
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Ci sono modifiche non committate: committa o annulla prima della release." >&2
  exit 1
fi
git checkout -q main
git pull -q --ff-only origin main
git fetch -q --tags origin
version=$(grep -oP "^const CARD_VERSION = 'v\K[0-9]+\.[0-9]+\.[0-9]+" rss-news-paper.js || true)
if [ -z "$version" ]; then
  echo "CARD_VERSION non trovata in rss-news-paper.js" >&2
  exit 1
fi
TAG="v$version"
if gh release view "$TAG" >/dev/null 2>&1; then
  echo "$TAG ha già la sua release"
  exit 0
fi
NOTES=".github/release-notes/$TAG.md"
echo "Creo la release $TAG"
if [ "$DRY_RUN" = 1 ]; then echo "[dry-run] gh release create $TAG --latest (note: $( [ -s "$NOTES" ] && echo file || echo generate ))"; exit 0; fi
if [ -s "$NOTES" ]; then
  gh release create "$TAG" --target "$(git rev-parse HEAD)" --title "$TAG" --notes-file "$NOTES" --latest
else
  gh release create "$TAG" --target "$(git rev-parse HEAD)" --title "$TAG" --generate-notes --latest
fi
echo "Release $TAG pubblicata."
