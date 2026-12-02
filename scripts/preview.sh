#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
port="${PORT:-4001}"
export JEKYLL_NO_BUNDLER_REQUIRE=true
if [[ -x /opt/homebrew/opt/ruby@3.3/bin/ruby ]]; then
  export PATH="/opt/homebrew/opt/ruby@3.3/bin:$PATH"
fi
jekyll_path="$(ruby -e 'puts Gem.bin_path("jekyll", "jekyll")')"
exec ruby "$jekyll_path" serve --config _config.yml,_config.preview.yml --baseurl "" --host 127.0.0.1 --port "$port" --destination _preview --disable-disk-cache
