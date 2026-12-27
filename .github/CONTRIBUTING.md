# Contributing to Gebo

Gebo is [OpenCode](https://github.com/anomalyco/opencode) with a small set of commits on top. The smaller the difference, the easier it is to follow OpenCode. So only changes to what Gebo does differently belong here. The rest [belongs in OpenCode](../CONTRIBUTING.md).

## Build and test

```sh
./gebo.sh                  # build and replace ~/.local/bin/gebo
```

```sh
cd packages/tui            # most changes are here
bun run test
bun run typecheck
```

Use the Bun version in `package.json` (`gebo.sh` keeps a copy in `.cache/`).

```sh
git diff v2.6.6 gebo       # compare with the OpenCode version in package.json
```

## Rebasing on OpenCode

```sh
git remote add upstream https://github.com/anomalyco/opencode.git   # once
git fetch --depth 1 upstream tag vX
git rebase --onto vX <old tag> gebo
./gebo.sh
```

- **Push the new tag too:** the version number counts the commits since that tag.
- **Docs:** Gebo's texts are in `.github/`, where GitHub looks first, so the root files rarely conflict.
- **Translated READMEs:** removed in Gebo. If a rebase stops on them:

```sh
git rm README.*.md
git rebase --continue
```

## Pull requests

Keep them small and about one thing. Say what changes for the user, and add a screenshot if the screen changes. Contributions are licensed under the [MIT License](../LICENSE).
