import type { ModelInfo, ProviderInfo } from "@opencode/client"
import { SessionNetwork } from "@opencode/schema/session-network"
import { createEffect, createSignal, onCleanup } from "solid-js"

const address = (model: ModelInfo, provider: ProviderInfo | undefined) => {
  const baseURL = model.settings?.baseURL ?? provider?.settings?.baseURL
  return typeof baseURL === "string" ? baseURL : undefined
}

export const runsLocally = (model: ModelInfo, provider: ProviderInfo | undefined) =>
  SessionNetwork.isLocalModel({ id: model.modelID ?? model.id, baseURL: address(model, provider) })

/** Whether llama-server is still loading the model that `current` returns; it is asked every second. */
export function createModelLoading(
  current: () => { readonly model: ModelInfo; readonly provider: ProviderInfo | undefined } | undefined,
) {
  const [loading, setLoading] = createSignal(false)
  createEffect(() => {
    const selected = current()
    setLoading(false)
    if (!selected || !runsLocally(selected.model, selected.provider)) return
    const id = selected.model.modelID ?? selected.model.id
    const url = `${address(selected.model, selected.provider)}/models`
    const state = { active: true }
    const read = () =>
      fetch(url, { signal: AbortSignal.timeout(1000) })
        .then((response) => response.json())
        .then((body: { data?: { id: string; aliases?: string[]; status?: { value?: string } }[] }) => {
          const found = body.data?.find((item) => item.id === id || item.aliases?.includes(id))
          if (state.active) setLoading(found?.status?.value === "loading")
        })
        .catch(() => undefined)
    void read()
    const timer = setInterval(read, 1000)
    onCleanup(() => {
      state.active = false
      clearInterval(timer)
    })
  })
  return loading
}
