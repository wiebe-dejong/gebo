<p align="center">
  <img src="assets/gebo/icon.png" width="96" alt="Gebo icon">
</p>

<h1 align="center">Gebo</h1>

<p align="center">
  Gebo is a coding agent for the terminal, made for Hidden Harvest.<br>
  It is a personal fork of <a href="https://github.com/anomalyco/opencode">OpenCode</a>, with a calmer screen and controls for models that run on your own Mac.
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/gebo/home-dark.png">
  <img src="assets/gebo/home-light.png" alt="The start screen of Gebo: the logo at the top left, and the prompt at the bottom with the model, its strength and the memory in use">
</picture>

> [!NOTE]
> Gebo is not built by the OpenCode team and is not affiliated with them. Almost all of the code is theirs.

## Install

You need a Mac with Apple silicon, git and Apple's Command Line Tools (`xcode-select --install`). There are no ready-made downloads: you build Gebo yourself.

```sh
git clone --filter=blob:none https://github.com/wiebe-dejong/gebo.git
cd gebo
./gebo.sh
```

The repo has the full history of OpenCode, so cloning can take a few minutes. The script downloads the version of [Bun](https://bun.sh) it needs into the repo, checks it against its checksum, builds Gebo and puts the command `gebo` in `~/.local/bin`. If your shell cannot find it, add that folder to your `PATH`.

## What you get

Gebo does what OpenCode does: it reads and edits the files of your project, runs commands, and works with the model you choose. This is what is different.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/gebo/session-dark.png">
  <img src="assets/gebo/session-light.png" alt="A session in Gebo: a question, the steps of the agent, and the change it made to a file">
</picture>

**A calmer screen.** Everything starts on the left, and the prompt is one line in a frame at the bottom. The agent, the model and its variant are below it; click the model or the variant to change it.

**Bars for context and memory.** The line at the bottom shows how full the context of the model is, and how much memory your Mac uses. With a local model, both run out sooner than you think. A bar turns to the warning colour at 80% and to the error colour at 95%.

**A slider for strength.** If all variants of a model are percentages, you choose one on a slider instead of from a list. It is made for the strength of a LoRA on a local model. See [Strength of a local model](#strength-of-a-local-model).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/gebo/strength-dark.png">
  <img src="assets/gebo/strength-light.png" alt="The slider for strength, set to 75%">
</picture>

**Next to OpenCode.** Gebo has its own command, background server and database, so you can use both on one Mac. An update of OpenCode never replaces Gebo.

**Its own name.** The logo, the terminal title and the notifications say Gebo, in the green of Hidden Harvest. Some texts, such as `gebo --help`, still say OpenCode.

## First start

```sh
cd ~/code/my-project
gebo
```

Connect a provider with `gebo auth login`, or set up a local model as below. Gebo has its own database, so a login in OpenCode does not carry over.

Everything else works as in OpenCode, and [its documentation](https://opencode.ai/docs) applies: [providers](https://opencode.ai/docs/providers), [models](https://opencode.ai/docs/models) and [agents](https://opencode.ai/docs/agents). Read `gebo` where it says `opencode`.

## Strength of a local model

Gebo works with any server that speaks the OpenAI API, such as `llama-server` from [llama.cpp](https://github.com/ggml-org/llama.cpp). Add it to `~/.config/opencode/opencode.jsonc`. With percentages as variants, you get the slider:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "model": "local/my-model",
  "providers": {
    "local": {
      "name": "Local",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": { "baseURL": "http://127.0.0.1:8080/v1" },
      "models": {
        "my-model": {
          "name": "My Model 30B",
          "capabilities": { "tools": true, "input": ["text"], "output": ["text"] },
          "limit": { "context": 65536, "output": 8192 },
          "variants": [
            { "id": "0%", "body": { "lora": [{ "id": 0, "scale": 0 }] } },
            { "id": "50%", "body": { "lora": [{ "id": 0, "scale": 0.5 }] } },
            { "id": "100%", "body": { "lora": [{ "id": 0, "scale": 1 }] } }
          ]
        }
      }
    }
  }
}
```

The `body` of a variant is sent along with each request. The steps can be anything, as long as every `id` is a whole number with a `%`. Until you choose, the slider shows `100%`, or the highest step if there is no `100%`; nothing extra is sent then, so the server uses its own setting.

## Keyboard shortcuts

| Keys | |
|---|---|
| ctrl+p | all commands |
| shift+tab | next agent |
| ctrl+t | the slider, or the next variant of the model |
| ←, →, home, end | move the slider |
| ctrl+x m | choose a model |
| ctrl+x n, ctrl+x l | new session, all sessions |
| shift+↩ | new line |
| esc | interrupt |
| ctrl+c | quit |

For the keys with ctrl+x, press ctrl+x first and then the letter.

## Where your data is

| Place | | Shared with OpenCode |
|---|---|---|
| `~/.config/opencode` | your settings, themes, commands and skills | yes |
| `~/.config/opencode/service-fork.json` | the settings of the background server | no |
| `~/.local/share/opencode/opencode-fork.db` | your sessions and logins | no |
| `~/.local/state/opencode` | the state of the app, such as your prompt history | partly |
| `~/.cache/opencode` | downloads that can be fetched again | yes |

`gebo debug paths` prints the folders on your Mac.

## What Gebo sends

Your prompts, and the files and output the agent reads, go to the provider of the model you choose. With a local model they stay on your Mac.

Gebo does not check for new versions of itself or of OpenCode. The rest is as in OpenCode: it gets its list of models from `models.opencode.ai` (set `OPENCODE_DISABLE_MODELS_FETCH=1` to turn that off), and the agent can search the web and open pages.

Gebo is not a sandbox. The agent has the same rights as you; permissions are there to keep you informed, not to lock it in. [SECURITY.md](SECURITY.md) has more.

## Updating

```sh
git pull --rebase
./gebo.sh
```

If Gebo was running, restart its server with `gebo service restart`.

The version has two parts: `2.6.6-fork.5` is OpenCode 2.6.6 with 5 commits of Gebo on top. [CONTRIBUTING.md](CONTRIBUTING.md) explains how Gebo moves to a new version of OpenCode.

## Uninstalling

```sh
gebo service stop
rm ~/.local/bin/gebo
```

This keeps your sessions and logins. To remove those too, delete `opencode-fork.db`, `opencode-fork.db-shm` and `opencode-fork.db-wal` in `~/.local/share/opencode`. The other folders are also used by OpenCode, if you have it.

## Contributing

Bugs and ideas about what Gebo changes are welcome as [issues](https://github.com/wiebe-dejong/gebo/issues). If something also goes wrong in OpenCode, report it [there](https://github.com/anomalyco/opencode/issues). [CONTRIBUTING.md](CONTRIBUTING.md) explains how to build and test.

## The name

Gebo (ᚷ) is the rune for *gift*. It sits next to [Jera](https://github.com/wiebe-dejong/Jera), the rune for *harvest*: a Mac app that runs several coding sessions side by side, and can start Gebo too.

## License

[MIT](../LICENSE), like OpenCode. The [README of OpenCode](../README.md) is still in this repo.
