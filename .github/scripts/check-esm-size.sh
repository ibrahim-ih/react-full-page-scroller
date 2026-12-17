#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || ! -f "$1" ]]; then
  echo "Pass an existing npm package archive as the only argument." >&2
  exit 1
fi

archive="$1"
tar -xOzf "$archive" package/package.json | node -e '
  const fs = require("node:fs")
  const pkg = JSON.parse(fs.readFileSync(0, "utf8"))
  if (pkg.module !== "dist/index.modern.mjs") {
    throw new Error("Update the ESM size check for the package module entry")
  }
'

bytes="$(tar -xOzf "$archive" package/dist/index.modern.mjs | gzip -n -9 | wc -c)"
printf 'Packed ESM bundle: %s bytes gzip (limit: 6912 bytes)\n' "$bytes"
if (( bytes > 6912 )); then
  echo "ESM bundle exceeds the gzip size budget." >&2
  exit 1
fi
