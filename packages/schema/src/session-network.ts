export * as SessionNetwork from "./session-network.js"

import type { SessionMetadata } from "./session-metadata.js"

/**
 * Gebo's network switch lives in the session metadata, so subagents and forks inherit it. `off` keeps the session on
 * this Mac. `on` gives the network back after that, but keeps cloud models away: they would receive the local history.
 */
export const KEY = "gebo.network"

export const isOff = (metadata: SessionMetadata | undefined) => metadata?.[KEY] === "off"

/** Whether the session is or was off the network, so only models on this Mac may read it. */
export const isPrivate = (metadata: SessionMetadata | undefined) => metadata?.[KEY] !== undefined

export function isLocalModel(model: { readonly id: string; readonly baseURL?: string }) {
  if (!model.baseURL || !URL.canParse(model.baseURL)) return false
  // Ollama serves its cloud models from the local address too.
  if (/[:-]cloud$/.test(model.id)) return false
  return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(model.baseURL).hostname)
}
