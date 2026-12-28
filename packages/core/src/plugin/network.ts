export * as NetworkPlugin from "./network.js"

import { define } from "@opencode/plugin/effect/plugin"
import { SessionNetwork } from "@opencode/schema/session-network"
import { Tool } from "@opencode/schema/tool"
import { Effect } from "effect"
import { SessionSandbox } from "../session/sandbox.js"
import { SessionStore } from "../session/store.js"

/** Hides and refuses the tools that need the network in a session that is off it. */
export const Plugin = define({
  id: "gebo.network",
  effect: Effect.fn("NetworkPlugin")(function* (ctx) {
    const store = yield* SessionStore.Service
    yield* ctx.session.hook("context", (event) =>
      Effect.gen(function* () {
        if (!SessionNetwork.isOff((yield* store.get(event.sessionID))?.metadata)) return
        event.tools = Object.fromEntries(
          Object.entries(event.tools).filter(([name]) => SessionSandbox.allowsTool(name)),
        )
      }),
    )
    yield* ctx.tool.hook("execute.before", (event) =>
      Effect.gen(function* () {
        if (SessionSandbox.allowsTool(event.tool)) return
        if (!SessionNetwork.isOff((yield* store.get(event.sessionID))?.metadata)) return
        return yield* new Tool.Error({ message: `${event.tool} is not available: this session is local.` })
      }),
    )
  }),
})
