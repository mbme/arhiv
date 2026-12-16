#!/usr/bin/env bash
set -euo pipefail

version=1.59.0
archive="just-${version}-x86_64-unknown-linux-musl.tar.gz"
sha256=409044617b6f06517c1035e55ca38c8c856ff8b650e41bc2aa1ef82d5903a23e
install_dir="$(mktemp -d "$RUNNER_TEMP/arhiv-just.XXXXXX")"
archive_path="$install_dir/$archive"

curl --fail --silent --show-error --location --retry 3 \
  --output "$archive_path" \
  "https://github.com/casey/just/releases/download/$version/$archive"
printf '%s  %s\n' "$sha256" "$archive_path" | sha256sum --check
tar -xzf "$archive_path" -C "$install_dir" just
rm "$archive_path"

"$install_dir/just" --version
"$install_dir/just" --list >/dev/null
echo "$install_dir" >> "$GITHUB_PATH"
