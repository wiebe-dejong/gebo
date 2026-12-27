# Contributing to Gebo

Gebo is [OpenCode](https://github.com/anomalyco/opencode) with a small set of commits on top. The fewer lines differ, the easier it is to follow OpenCode, so a change belongs here only if it is about what Gebo does differently. Everything else belongs in OpenCode, which has [its own rules](../CONTRIBUTING.md).

## Build and test

```sh
./gebo.sh
```

This builds Gebo and replaces the command `gebo` in `~/.local/bin`. Most changes are in `packages/tui`:

```sh
cd packages/tui
bun run test
bun run typecheck
```

Use the version of Bun in `package.json`. `gebo.sh` keeps a copy in `.cache/`.

To see everything that Gebo changes, compare it with the OpenCode version in `package.json`:

```sh
git diff v2.6.6 gebo
```

## Following OpenCode

The commits of Gebo are moved on top of each new version:

```sh
git remote add upstream https://github.com/anomalyco/opencode.git   # once
git fetch --depth 1 upstream tag vX
git rebase --onto vX <old tag> gebo
./gebo.sh
```

Push the new tag as well: `gebo.sh` counts the commits since that tag for the version number.

The texts about Gebo are in `.github/`, where GitHub looks first. The README, contributing guide and security policy in the root are from OpenCode, so they rarely conflict here.

The translated READMEs of OpenCode are removed. If the rebase stops because a new version changed them, remove them again:

```sh
git rm README.*.md
git rebase --continue
```

## Pull requests

Keep them small and about one thing. Say what changes for the user, and add a screenshot if the screen changes. Contributions are licensed under the [MIT License](../LICENSE).
