# Security policy

## Reporting a vulnerability

Almost all code is from OpenCode.

- **Also in OpenCode:** report it under [OpenCode's security policy](../SECURITY.md).
- **Only in Gebo:** open an [issue](https://github.com/wiebe-dejong/gebo/issues) saying only that you found a vulnerability, with no details. We will find a private way to share the rest.

One person maintains Gebo, with no guaranteed response time.

## Supported versions

Only the latest commit on branch `gebo` gets fixes. Gebo does not update itself: run `git pull --rebase` and `./gebo.sh`.

## Security model

- **Not a sandbox:** the agent runs commands and edits files with your permissions. For isolation, use a container or virtual machine.
- **Local logins:** stored in Gebo's database in `~/.local/share/opencode`, readable by other programs running as you.
- **Model providers:** what you send to a model goes to its provider under its terms.
