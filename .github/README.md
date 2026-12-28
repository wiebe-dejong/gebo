<p align="center">
  <img src="assets/gebo/icon.png" width="96" alt="Gebo icon">
</p>

<h1 align="center">Gebo</h1>

<p align="center">
  A coding agent for the terminal.<br>
  <a href="https://github.com/anomalyco/opencode">OpenCode</a>, with a calmer screen and controls for models that run on your own Mac.
</p>

**A calmer screen.** Everything starts on the left, and the prompt is one line. Click the model or its variant to change it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/gebo/home-dark.png">
  <img src="assets/gebo/home-light.png" alt="Gebo start screen with logo, prompt, model, strength and Mac memory">
</picture>

**Know what is left.** The bottom line shows how full the context of the model is, and how much memory your Mac uses. The bars change colour at 80% and again at 95%.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/gebo/session-dark.png">
  <img src="assets/gebo/session-light.png" alt="Gebo session showing a prompt, agent steps and a file edit">
</picture>

**Strength on a slider.** Set how strongly a LoRA, a small add-on to a model, counts. [Set it up](#local-models).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/gebo/strength-dark.png">
  <img src="assets/gebo/strength-light.png" alt="Strength slider set to 75%">
</picture>

**Local with one key.** `ctrl+y` takes a session off the internet: a model on your Mac, no web or MCP tools, and commands that reach only your Mac. Turn it back on when you need it; cloud models stay out of that session.

**Next to OpenCode.** Gebo has its own command, server and database, so you can use both. An OpenCode update never replaces it.

Some texts, such as `gebo --help`, still say OpenCode.

> [!NOTE]
> A personal fork, made for Hidden Harvest. Not built by the OpenCode team or affiliated with them, but almost all of the code is theirs.

## Install

You need an Apple silicon Mac, `git` and Apple's Command Line Tools (`xcode-select --install`). There are no ready-made downloads: you build it yourself.

```sh
git clone --filter=blob:none https://github.com/wiebe-dejong/gebo.git
cd gebo
./gebo.sh
```

Cloning can take a few minutes: the repo has the full history of OpenCode. The script downloads the [Bun](https://bun.sh) version it needs into the repo, checks its checksum, and puts `gebo` in `~/.local/bin`. Add that folder to your `PATH` if your shell cannot find it.

## Start

```sh
cd ~/code/my-project
gebo
```

Choose a [model on your Mac](#local-models), or connect a provider with `gebo auth login`, even if you did so in OpenCode.

The rest works as in the [OpenCode docs](https://opencode.ai/docs): [providers](https://opencode.ai/docs/providers), [models](https://opencode.ai/docs/models), [agents](https://opencode.ai/docs/agents). Read `gebo` where they say `opencode`.

<details>
<summary>Keyboard shortcuts</summary>

| Keys | Action |
|---|---|
| `ctrl+p` | All commands |
| `shift+tab` | Next agent |
| `ctrl+t` | Strength slider, or next model variant |
| `←`, `→`, `home`, `end` | Move slider |
| `ctrl+y` | Internet or local |
| `ctrl+x m` | Choose model |
| `ctrl+x n`, `ctrl+x l` | New session, all sessions |
| `shift+↩` | New line |
| `esc` | Interrupt |
| `ctrl+c` | Quit |

For `ctrl+x` keys, press `ctrl+x` then the letter.

</details>

## Local models

```sh
brew install llama.cpp
```

Gebo finds the GGUF models on your Mac and lists them under `On this Mac`. It starts `llama-server` with your first question, or uses the one that already runs. A model leaves your memory after ten idle minutes. A LoRA gets the slider if its name starts with the name of its model.

Any other server that speaks the OpenAI API goes in `~/.config/opencode/opencode.jsonc`. Variants named as percentages give you the slider.

<details>
<summary>Example with a slider</summary>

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

- Choose any steps, as long as every `id` is a whole number with a `%`.
- The `body` of the chosen step is sent with each request.
- Until you choose, the slider shows `100%`, or the highest step. Nothing extra is sent then: the server uses its own setting.

</details>

## Data and privacy

**Your prompts**, and the files and output the agent reads, go to the provider of your model. With a local model they stay on your Mac.

**Other traffic** is as in OpenCode, without the check for updates. Gebo gets its list of models from `models.opencode.ai` (`OPENCODE_DISABLE_MODELS_FETCH=1` turns this off), and the agent can search the web and open pages.

**Gebo is not a sandbox.** The agent has the same rights as you. Permissions keep you informed, they do not lock it in. [More about security](SECURITY.md).

| Path | Contents | Shared with OpenCode |
|---|---|---|
| `~/.config/opencode` | Settings, themes, commands, skills | yes |
| `~/.config/opencode/service-fork.json` | Background server settings | no |
| `~/.local/share/opencode/opencode-fork.db` | Sessions and logins | no |
| `~/.local/state/opencode` | App state, such as prompt history | partly |
| `~/.cache/opencode` | Downloads that can be fetched again | yes |

`gebo debug paths` prints the folders on your Mac.

## Update

```sh
git pull --rebase
./gebo.sh
gebo service restart   # if Gebo was running
```

Version `2.6.6-fork.5` is OpenCode 2.6.6 with 5 commits of Gebo on top.

## Uninstall

```sh
gebo service stop
rm ~/.local/bin/gebo
```

Your sessions and logins stay. To remove them too, delete `opencode-fork.db`, `opencode-fork.db-shm` and `opencode-fork.db-wal` in `~/.local/share/opencode`. The other folders are also used by OpenCode, if you have it.

## Contributing

Bugs and ideas are welcome as [issues](https://github.com/wiebe-dejong/gebo/issues). Does it also go wrong in OpenCode? Report it [there](https://github.com/anomalyco/opencode/issues). To change something yourself, read [CONTRIBUTING.md](CONTRIBUTING.md).

## Name and license

Gebo (ᚷ) is the rune for *gift*. It sits next to [Jera](https://github.com/wiebe-dejong/Jera), the rune for *harvest*: a Mac app that runs several coding sessions side by side, and can start Gebo too.

[MIT](../LICENSE), like OpenCode. Its [README](../README.md) is still in this repo.
