#!/usr/bin/env bash
# Downloads MediaPipe's Pose Landmarker "lite" float16 model (~5.5 MB) into
# apps/web/public/models and pins its SHA-256 in apps/web/src/generated/model-hash.ts.
# The app self-hosts the model; browsers never fetch it from Google at runtime.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
URL="https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
DEST="$ROOT/apps/web/public/models/pose_landmarker_lite.task"
HASH_FILE="$ROOT/apps/web/src/generated/model-hash.ts"

mkdir -p "$(dirname "$DEST")"
echo "Downloading $URL"
curl -fL --retry 3 -o "$DEST.part" "$URL"
mv "$DEST.part" "$DEST"

# shasum ships with macOS; most Linux build images (e.g. Vercel, Netlify) have sha256sum.
if command -v shasum >/dev/null 2>&1; then
  SHA="$(shasum -a 256 "$DEST" | awk '{print $1}')"
else
  SHA="$(sha256sum "$DEST" | awk '{print $1}')"
fi
SIZE="$(wc -c < "$DEST" | tr -d ' ')"
echo "Saved $DEST ($SIZE bytes)"
echo "SHA-256: $SHA"

cat > "$HASH_FILE" <<TS
// Written by scripts/fetch-model.sh. Empty = integrity check skipped (dev only).
export const MODEL_FILE = 'pose_landmarker_lite.task';
export const MODEL_SHA256 = '$SHA';
TS
echo "Pinned hash in apps/web/src/generated/model-hash.ts"
