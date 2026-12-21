#!/bin/sh
# Bouwt Gebo en zet het commando in ~/.local/bin/gebo.
# Nieuwe versie van OpenCode: git fetch --depth 1 upstream tag vX && git rebase --onto vX <oude tag> gebo
set -e
cd "$(dirname "$0")"

# De bouw vraagt precies de versie van bun uit package.json; de bun van het systeem blijft zoals hij is.
versie=$(sed -n 's/.*"packageManager": "bun@\(.*\)".*/\1/p' package.json)
bun="$PWD/.cache/bun-$versie/bun-darwin-aarch64"
if [ ! -x "$bun/bun" ]; then
  map=$(dirname "$bun")
  bron="https://github.com/oven-sh/bun/releases/download/bun-v$versie"
  mkdir -p "$map"
  (cd "$map" && curl -fsSLO "$bron/bun-darwin-aarch64.zip" && curl -fsSLO "$bron/SHASUMS256.txt" &&
    grep ' bun-darwin-aarch64.zip$' SHASUMS256.txt | shasum -a 256 -c - && unzip -oq bun-darwin-aarch64.zip)
fi
export PATH="$bun:$PATH"

# Het kanaal `fork` geeft Gebo een eigen server en database naast OpenCode.
opencode=$(sed -n 's/^  "version": "\(.*\)".*/\1/p' package.json)
export OPENCODE_CHANNEL=fork OPENCODE_VERSION="$opencode-fork.$(git rev-list --count "v$opencode..HEAD")"
HUSKY=0 bun install --frozen-lockfile
bun run --cwd packages/cli script/build.ts --single --skip-install --skip-web-ui

mkdir -p "$HOME/.local/bin"
cp packages/cli/dist/cli-darwin-arm64/bin/opencode "$HOME/.local/bin/gebo.nieuw"
mv "$HOME/.local/bin/gebo.nieuw" "$HOME/.local/bin/gebo"
"$HOME/.local/bin/gebo" --version
