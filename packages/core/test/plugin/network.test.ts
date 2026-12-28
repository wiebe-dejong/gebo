import { NetworkPlugin } from "@opencode/core/plugin/network"
import { SessionStore } from "@opencode/core/session/store"
import { expect, test } from "bun:test"
import { Effect, Exit } from "effect"

const setup = async (metadata: Record<string, string> | undefined) => {
  const hooks: Record<string, (event: object) => Effect.Effect<void, unknown>> = {}
  const domain = {
    hook: (name: string, callback: (typeof hooks)[string]) => Effect.sync(() => void (hooks[name] = callback)),
  }
  await Effect.runPromise(
    NetworkPlugin.Plugin.effect({ session: domain, tool: domain } as never).pipe(
      Effect.provideService(SessionStore.Service, { get: () => Effect.succeed({ metadata }) } as never),
      Effect.scoped,
    ) as Effect.Effect<void>,
  )
  return {
    async tools() {
      const event = { tools: { read: {}, shell: {}, webfetch: {}, execute: {}, github_create_issue: {} } }
      await Effect.runPromise(hooks.context!(event))
      return Object.keys(event.tools)
    },
    call: async (tool: string) => Exit.isSuccess(await Effect.runPromiseExit(hooks["execute.before"]!({ tool }))),
  }
}

test("a local session has no tools that need the network", async () => {
  const local = await setup({ "gebo.network": "off" })
  expect(await local.tools()).toEqual(["read", "shell"])
  expect(await local.call("read")).toBe(true)
  // Refused as well: a model can call a tool it was not offered.
  expect(await local.call("webfetch")).toBe(false)
  expect(await local.call("github_create_issue")).toBe(false)
})

test("other sessions keep every tool", async () => {
  for (const metadata of [undefined, { "gebo.network": "on" }]) {
    const session = await setup(metadata)
    expect(await session.tools()).toHaveLength(5)
    expect(await session.call("webfetch")).toBe(true)
  }
})
