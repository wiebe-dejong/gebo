import { execFile, spawn } from "node:child_process"
import { existsSync } from "node:fs"
import { mkdir, open, writeFile } from "node:fs/promises"
import { createServer } from "node:net"
import { totalmem } from "node:os"
import path from "node:path"
import { define } from "@opencode/plugin/effect/plugin"
import { Global } from "@opencode/util/global"
import { Effect, Schedule } from "effect"
import { Config } from "../../config.js"
import { Model } from "../../model.js"
import type { PluginInternal } from "../internal.js"

export const providerID = "llama"

export type LlamaModel = {
  readonly id: string
  readonly name: string
  readonly context?: number
  readonly lora: boolean
  readonly vision?: boolean
}
type FileModel = LlamaModel & { readonly file: string; readonly adapter?: string }
type Server = { readonly origin: string; readonly models: readonly LlamaModel[] }
type Listed = {
  readonly id: string
  readonly owned_by?: string
  readonly status?: { readonly args?: readonly string[] }
  readonly meta?: { readonly n_ctx?: number }
  readonly architecture?: { readonly input_modalities?: readonly string[] }
}

// A LoRA's strengths. Named as percentages, they give the model a slider.
const STRENGTHS = Array.from({ length: 26 }, (_, index) => index * 5)
const REFRESH = 30_000

const run = (command: string, args: readonly string[]) =>
  new Promise<string>((resolve) => execFile(command, [...args], (_error, stdout) => resolve(stdout))).catch(() => "")

const request = (url: string) => fetch(url, { signal: AbortSignal.timeout(2000) }).catch(() => undefined)

/** The models of a llama-server; undefined when something else answers. */
export async function readServer(origin: string): Promise<(Server & { readonly router: boolean }) | undefined> {
  const body = (await request(`${origin}/v1/models`)
    .then((response) => (response?.ok ? response.json() : undefined))
    .catch(() => undefined)) as { data?: Listed[] } | undefined
  const listed = Array.isArray(body?.data) ? body.data.filter((model) => model.owned_by === "llamacpp") : []
  if (listed.length === 0) return undefined
  const router = listed.some((model) => model.status)
  const adapters = router ? undefined : await request(`${origin}/lora-adapters`).then((response) => response?.json())
  return {
    origin,
    router,
    models: listed.map((model) => {
      const args = model.status?.args ?? []
      const size = Number(args[args.findIndex((arg) => arg === "--ctx-size" || arg === "-c") + 1])
      return {
        id: model.id,
        name: model.id,
        context: args.includes("--ctx-size") || args.includes("-c") ? size : model.meta?.n_ctx,
        lora: router ? args.includes("--lora") : Array.isArray(adapters) && adapters.length > 0,
        vision: model.architecture?.input_modalities?.includes("image"),
      }
    }),
  }
}

/** A running llama-server. One with several models goes first: it starts the others itself, one for each model. */
async function findServer() {
  const listening = await run("/usr/sbin/lsof", ["-nP", "-iTCP", "-sTCP:LISTEN", "-a", "-c", "llama-server", "-Fn"])
  const ports = new Set([...listening.matchAll(/^n.*:(\d+)$/gm)].map((match) => match[1]))
  const servers = await Promise.all([...ports].map((port) => readServer(`http://127.0.0.1:${port}`)))
  const found = servers.filter((server) => server !== undefined)
  return found.find((server) => server.router) ?? found[0]
}

const WIDTH: Record<number, number> = { 0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8 }

/** The text and number fields of a GGUF file, up to where `bytes` ends. The long ones, such as the vocabulary, come last. */
export function parseGguf(bytes: Buffer) {
  const fields = new Map<string, string | number>()
  if (bytes.length < 24 || bytes.toString("latin1", 0, 4) !== "GGUF") return fields
  let offset = 16
  // Every read past the end gives undefined, which ends the loop.
  const take = (length: number) => {
    offset += length
    return offset <= bytes.length ? bytes.subarray(offset - length, offset) : undefined
  }
  const long = () => Number(take(8)?.readBigUInt64LE() ?? Infinity)
  const text = () => take(long())?.toString("utf8")
  for (let left = long(); left > 0; left--) {
    const key = text()
    const type = take(4)?.readUInt32LE()
    if (key === undefined || type === undefined) return fields
    if (type === 9) {
      const item = take(4)?.readUInt32LE() ?? 0
      const count = long()
      if (item !== 8) take((WIDTH[item] ?? Infinity) * count)
      if (item === 8) for (let index = 0; index < count && offset <= bytes.length; index++) take(long())
      continue
    }
    const value = type === 8 ? text() : take(WIDTH[type] ?? Infinity)
    if (value === undefined) return fields
    if (typeof value === "string") fields.set(key, value)
    if (typeof value !== "string" && type === 4) fields.set(key, value.readUInt32LE())
    if (typeof value !== "string" && type === 10) fields.set(key, Number(value.readBigUInt64LE()))
  }
  return fields
}

/** The chat models among GGUF files, and each LoRA together with the model it belongs to. */
export function fileModels(files: readonly { readonly file: string; readonly fields: Map<string, string | number> }[]) {
  const described = files.map(({ file, fields }) => {
    const id = path.basename(file, ".gguf").replace(/-00001-of-\d+$/, "")
    const architecture = String(fields.get("general.architecture") ?? "")
    return {
      file,
      id,
      architecture,
      type: fields.get("general.type") ?? "model",
      name: String(fields.get("general.name") ?? id),
      context: Number(fields.get(`${architecture}.context_length`) ?? 0),
      embedding: fields.has(`${architecture}.pooling_type`),
    }
  })
  const bases = described.filter((item) => item.type === "model" && item.context > 0 && !item.embedding)
  // Larger windows cost memory that a Mac with less than 32 GB needs for the model itself.
  const largest = totalmem() >= 32 * 1024 ** 3 ? 65_536 : 32_768
  const model = (base: (typeof bases)[number]): FileModel => ({
    id: base.id,
    name: base.name,
    context: Math.min(base.context, largest),
    lora: false,
    file: base.file,
  })
  const adapters = described
    .filter((item) => item.type === "adapter")
    .flatMap((adapter) => {
      const base = bases.find(
        (item) =>
          item.architecture === adapter.architecture && adapter.name.toLowerCase().startsWith(item.name.toLowerCase()),
      )
      return base ? [{ ...model(base), id: adapter.id, name: adapter.name, lora: true, adapter: adapter.file }] : []
    })
  return [...bases.map(model), ...adapters]
}

/** Spotlight knows every model on this Mac, so there is no folder to configure. */
async function findFiles() {
  const listed = (await run("/usr/bin/mdfind", ["kMDItemFSName == '*.gguf'c"])).split("\n")
  // Only the first part of a split model can be opened.
  const files = listed.filter((file) => file && !/-(?!00001)\d{5}-of-\d+\.gguf$/i.test(file)).toSorted()
  const read = await Promise.all(
    files.map(async (file) => {
      const handle = await open(file).catch(() => undefined)
      if (!handle) return undefined
      const { buffer, bytesRead } = await handle.read(Buffer.alloc(256 * 1024), 0, 256 * 1024, 0)
      await handle.close()
      return { file, fields: parseGguf(buffer.subarray(0, bytesRead)) }
    }),
  )
  return fileModels(read.filter((item) => item !== undefined))
}

/** The llama-server configuration for the models on disk; it loads one at a time and frees it after ten idle minutes. */
export const preset = (models: readonly FileModel[]) =>
  [
    "version = 1\n\n[*]\nparallel = 1\nsleep-idle-seconds = 600\ncache-ram = 2048\n",
    ...models.map(
      (model) =>
        `[${model.id}]\nmodel = ${model.file}\nctx-size = ${model.context}\n${model.adapter ? `lora = ${model.adapter}\n` : ""}`,
    ),
  ].join("\n")

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer()
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const address = server.address()
      server.close(() => resolve(typeof address === "object" && address ? address.port : 0))
    })
  })

const program = () =>
  [...(process.env.PATH ?? "").split(path.delimiter), "/opt/homebrew/bin", "/usr/local/bin"]
    .map((directory) => path.join(directory, "llama-server"))
    .find((file) => existsSync(file))

// Every project in this Gebo server shares one llama-server.
const shared: {
  checked: number
  server?: Server
  /** The server Gebo started, while it runs. */
  own?: Server
  files: readonly FileModel[]
  starting?: Promise<Server | undefined>
} = { checked: 0, files: [] }

async function discover() {
  if (Date.now() - shared.checked < REFRESH) return
  shared.checked = Date.now()
  const server = (await findServer()) ?? shared.own
  // A server Gebo started lists only IDs, so the names come from the files.
  shared.files = program() ? await findFiles() : []
  shared.server = server && {
    ...server,
    models: server.models.map((model) => ({
      ...model,
      name: shared.files.find((file) => file.id === model.id)?.name ?? model.name,
    })),
  }
}

async function start(directory: string): Promise<Server | undefined> {
  const command = program()
  if (!command || shared.files.length === 0) return undefined
  await mkdir(directory, { recursive: true })
  const file = path.join(directory, "llama-models.ini")
  await writeFile(file, preset(shared.files))
  const port = await freePort()
  const child = spawn(
    command,
    ["--models-preset", file, "--models-max", "1", "--host", "127.0.0.1", "--port", String(port)],
    { stdio: "ignore" },
  )
  const state = { ended: false }
  child.once("error", () => (state.ended = true))
  const stop = () => void child.kill()
  process.once("exit", stop)
  child.once("exit", () => {
    state.ended = true
    shared.own = undefined
    process.off("exit", stop)
  })
  const origin = `http://127.0.0.1:${port}`
  for (let attempt = 0; attempt < 100 && !state.ended; attempt++) {
    if ((await request(`${origin}/health`))?.ok) return (shared.own = { origin, models: shared.files })
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  stop()
  return undefined
}

/** The server to send a request to. Starts one only when none is running, so two never load a model side by side. */
async function ensure(directory: string) {
  if (shared.server && (await request(`${shared.server.origin}/health`))?.ok) return shared.server
  shared.starting ??= (async () => {
    shared.checked = 0
    await discover()
    shared.server ??= await start(directory)
    return shared.server
  })().finally(() => (shared.starting = undefined))
  return shared.starting
}

/** Runs the models on this Mac with llama-server, without any configuration. */
export const LlamaPlugin = define({
  id: "gebo.provider.llama",
  effect: Effect.fn("LlamaPlugin")(function* (ctx) {
    // Tests must not depend on the models of the Mac they run on.
    if (process.platform !== "darwin" || process.env.NODE_ENV === "test") return
    const config = yield* Config.Service
    const global = yield* Global.Service
    const scope = yield* Effect.scope
    const loaded = { hash: "", origin: undefined as string | undefined, models: [] as readonly LlamaModel[] }

    yield* ctx.provider.transform((providers) => {
      if (loaded.models.length === 0) return
      providers.update(providerID, (provider) => {
        provider.name = "On this Mac"
        provider.activation = "enabled"
        provider.package = "@opencode/ai/providers/openai-compatible"
        // Without a server yet, the address only marks the models as local; the first request starts one.
        provider.settings = { baseURL: `${loaded.origin ?? "http://127.0.0.1"}/v1`, provider: providerID, apiKey: "" }
      })
      for (const item of loaded.models) {
        providers.models.update(providerID, item.id, (model) => {
          model.modelID = Model.ID.make(item.id)
          model.name = item.name
          model.capabilities = { tools: true, input: item.vision ? ["text", "image"] : ["text"], output: ["text"] }
          if (item.context) model.limit.context = item.context
          model.limit.output = 8192
          if (!item.lora) return
          model.variants = STRENGTHS.map((percent) => ({
            id: Model.VariantID.make(`${percent}%`),
            body: { lora: [{ id: 0, scale: percent / 100 }] },
          }))
        })
      }
    })

    const refresh = Effect.gen(function* () {
      yield* Effect.promise(discover)
      // A server the user configured already has its models in the list.
      const configured = JSON.stringify((yield* config.entries()).map((entry) => ("info" in entry ? entry.info : {})))
      const port = shared.server && new URL(shared.server.origin).port
      const known = port !== undefined && new RegExp(`(127\\.0\\.0\\.1|localhost):${port}\\b`).test(configured)
      const models = known ? [] : (shared.server?.models ?? shared.files)
      const hash = JSON.stringify([shared.server?.origin, models])
      if (hash === loaded.hash) return
      loaded.hash = hash
      loaded.origin = shared.server?.origin
      loaded.models = models
      yield* ctx.provider.reload()
    })
    yield* refresh.pipe(
      Effect.catchCause((cause) => Effect.logWarning("failed to look for local models", { cause })),
      Effect.repeat(Schedule.spaced(REFRESH)),
      Effect.forkScoped,
    )

    yield* ctx.session.hook(
      "model.request",
      (event) =>
        Effect.gen(function* () {
          const server = yield* Effect.promise(() => ensure(global.cache).catch(() => undefined))
          if (!server) return
          event.baseURL = `${server.origin}/v1`
          // Clients follow the loading of a model at the provider's address.
          if (server.origin !== loaded.origin) yield* refresh.pipe(Effect.forkIn(scope))
        }),
      { providerID },
    )
  }),
} satisfies PluginInternal.InternalPlugin)
