#!/usr/bin/env bash
#
# Regenerates the favicon, Apple touch icon and OpenGraph card from the single
# source logo.
#
# Run from the repository root, inside the nix dev shell:
#
#     npm run assets:logo
#
# The outputs are committed to git deliberately. They change only when the
# logo does, and committing them keeps ImageMagick out of the Dockerfile —
# the container build stays a plain `npm ci && npm run build`.
#
# Requires: imagemagick, oxipng (both provided by flake.nix).

set -euo pipefail

readonly SOURCE="src/assets/zabnatca-logo.png"
readonly OUT_DIR="public"

# Flat colour composited behind the logo for the formats that cannot show
# transparency sensibly.
#
# iOS ignores alpha in an Apple touch icon and composites it onto black, and
# most social platforms do the same for OpenGraph cards. Both would otherwise
# render the gold Zia mark on an arbitrary background.
#
# This is Catppuccin Mocha's `base`, matching the site default. It is
# intentionally *not* wired to `$active-flavor`: a home-screen icon and a
# social card are standalone artwork, and there is no benefit to them changing
# colour when the site's flavour does.
readonly BACKDROP="#1e1e2e"

if [[ ! -f "${SOURCE}" ]]; then
  echo "error: ${SOURCE} not found — run this from the repository root" >&2
  exit 1
fi

mkdir -p "${OUT_DIR}"

echo "==> favicon.ico (16/32/48)"
# A multi-resolution .ico rather than a single size: browsers pick 16px for
# tabs and 32px for bookmarks, and downscaling a 420px source to 16px in the
# browser turns the NATCA seal into mush.
magick "${SOURCE}" \
  -background none \
  -filter Lanczos \
  \( -clone 0 -resize 16x16 \) \
  \( -clone 0 -resize 32x32 \) \
  \( -clone 0 -resize 48x48 \) \
  -delete 0 \
  "${OUT_DIR}/favicon.ico"

echo "==> apple-touch-icon.png (180x180)"
# 180x180 is the size current iOS asks for. The logo is inset slightly so it
# does not collide with the rounded-corner mask iOS applies.
magick "${SOURCE}" \
  -background "${BACKDROP}" \
  -filter Lanczos \
  -resize 156x156 \
  -gravity center \
  -extent 180x180 \
  -alpha remove -alpha off \
  "${OUT_DIR}/apple-touch-icon.png"

echo "==> og-image.png (1200x630)"
# 1200x630 is the aspect ratio Facebook, LinkedIn, Slack and iMessage all
# expect. Anything else gets cropped unpredictably.
magick "${SOURCE}" \
  -background "${BACKDROP}" \
  -filter Lanczos \
  -resize 420x420 \
  -gravity center \
  -extent 1200x630 \
  -alpha remove -alpha off \
  "${OUT_DIR}/og-image.png"

echo "==> recompressing PNGs"
# ImageMagick's PNG encoder is not competitive. oxipng typically takes another
# 20-40% off with no visual change, which matters for the touch icon that
# every phone downloads.
oxipng --opt max --strip safe --quiet \
  "${OUT_DIR}/apple-touch-icon.png" \
  "${OUT_DIR}/og-image.png"

echo
echo "done:"
# `du` rather than parsing `ls -l`, which shellcheck rightly flags (SC2012).
for asset in "${OUT_DIR}/favicon.ico" "${OUT_DIR}/apple-touch-icon.png" "${OUT_DIR}/og-image.png"; do
  printf '  %-28s %s\n' "${asset}" "$(du -h "${asset}" | cut -f1)"
done
