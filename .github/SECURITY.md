# Security policy

## Reporting a vulnerability

Almost all of the code is from OpenCode. If the problem is there too, report it to OpenCode, as described in [its security policy](../SECURITY.md).

Is it in something Gebo changes? Open an [issue](https://github.com/wiebe-dejong/gebo/issues) that only says you found a vulnerability, without details, and we will find a private way to share the rest. Gebo is maintained by one person, so there is no guaranteed response time.

## Supported versions

Only the latest commit on the branch `gebo` gets fixes. Gebo does not update itself: run `git pull --rebase` and `./gebo.sh`.

## Good to know

- Gebo is not a sandbox. The agent runs commands and edits files with your own permissions. For real isolation, run it in a container or a virtual machine.
- Your logins are in the database of Gebo, in `~/.local/share/opencode`. Other programs that run as you can read it.
- What you send to a model goes to its provider, under the terms of that provider.
