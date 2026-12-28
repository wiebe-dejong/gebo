import { fileModels, parseGguf, preset, readServer } from "@opencode/core/plugin/provider/llama"
import { describe, expect, test } from "bun:test"

const text = (value: string) => {
  const length = Buffer.alloc(8)
  length.writeBigUInt64LE(BigInt(Buffer.byteLength(value)))
  return Buffer.concat([length, Buffer.from(value)])
}
const number = (value: number) => {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value)
  return bytes
}
const count = (value: number) => {
  const bytes = Buffer.alloc(8)
  bytes.writeBigUInt64LE(BigInt(value))
  return bytes
}
const gguf = (fields: Record<string, string | number | string[]>) =>
  Buffer.concat([
    Buffer.from("GGUF"),
    number(3),
    count(0),
    count(Object.keys(fields).length),
    ...Object.entries(fields).flatMap(([key, value]) => {
      if (typeof value === "string") return [text(key), number(8), text(value)]
      if (typeof value === "number") return [text(key), number(4), number(value)]
      return [text(key), number(9), number(8), count(value.length), ...value.map(text)]
    }),
  ])

const base = gguf({
  "general.architecture": "glimmer",
  "general.type": "model",
  "general.name": "Glimmer-30B",
  "general.tags": ["chat", "code"],
  "glimmer.context_length": 1_048_576,
})
const adapter = gguf({
  "general.architecture": "glimmer",
  "general.type": "adapter",
  "general.name": "Glimmer-30B-Terse-LoRA",
})

describe("LlamaPlugin", () => {
  test("reads GGUF fields, also when the file is cut off", () => {
    expect(parseGguf(base).get("glimmer.context_length")).toBe(1_048_576)
    for (let end = 0; end < base.length; end++) expect(() => parseGguf(base.subarray(0, end))).not.toThrow()
    expect(parseGguf(Buffer.from("not a model, but long enough to look at")).size).toBe(0)
  })

  test("offers each model, and each LoRA with the model it belongs to", () => {
    const models = fileModels([
      { file: "/models/glimmer.gguf", fields: parseGguf(base) },
      { file: "/models/terse.gguf", fields: parseGguf(adapter) },
      {
        file: "/models/other.gguf",
        fields: parseGguf(gguf({ "general.architecture": "x", "general.type": "adapter" })),
      },
    ])
    expect(models.map((model) => [model.id, model.name, model.lora])).toEqual([
      ["glimmer", "Glimmer-30B", false],
      ["terse", "Glimmer-30B-Terse-LoRA", true],
    ])
    expect(models[0]!.context).toBeLessThanOrEqual(65_536)
    expect(preset(models)).toContain("[terse]\nmodel = /models/glimmer.gguf")
    expect(preset(models)).toContain("lora = /models/terse.gguf")
  })

  test("reads the models of a running server and ignores other servers", async () => {
    const reply = { owned_by: "llamacpp" }
    const server = Bun.serve({
      port: 0,
      fetch: () =>
        Response.json({ data: [{ id: "a", status: { args: ["--lora", "x.gguf", "--ctx-size", "4096"] }, ...reply }] }),
    })
    const other = Bun.serve({ port: 0, fetch: () => Response.json({ data: [{ id: "b", owned_by: "vllm" }] }) })
    expect(await readServer(server.url.origin)).toMatchObject({
      router: true,
      models: [{ id: "a", context: 4096, lora: true }],
    })
    expect(await readServer(other.url.origin)).toBeUndefined()
    await Promise.all([server.stop(true), other.stop(true)])
  })
})
