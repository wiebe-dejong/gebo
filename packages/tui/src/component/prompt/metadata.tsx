import { RGBA, TextAttributes, type BoxRenderable } from "@opentui/core"
import { useTerminalDimensions } from "../../util/terminal-dimensions"
import { createMemo, createSignal, Show } from "solid-js"
import { useTheme } from "../../context/theme"
import { Locale } from "../../util/locale"
import { stringWidth } from "../../util/string-width"

const METER = 10

export function PromptMetadataRow(props: {
  mode: "normal" | "shell"
  agent?: string
  auto: boolean
  model: string
  provider: string
  variant?: string
  /** From 0 to 1, drawn as a meter beside the variant. */
  strength?: number
  /** What the workspace's limits leave for the model, once it is running low. */
  limit?: { readonly text: string; readonly danger: boolean }
  network?: "internet" | "local"
  muted: boolean
  highlight: RGBA
  agentAlpha: number
  modelAlpha: number
  variantAlpha: number
  onModel?: () => void
  onVariant?: () => void
  onNetwork?: () => void
}) {
  const theme = useTheme()
  const dimensions = useTerminalDimensions()
  // The row's own width once laid out: beside the session tabs the prompt is narrower than the terminal.
  const [measured, setMeasured] = createSignal<number>()
  const knob = () => Math.round((props.strength ?? 0) * (METER - 1))
  const layout = createMemo(() => {
    if (props.mode === "shell") return { agent: props.agent ?? "Shell", model: "" }
    return promptMetadataLayout({
      width: measured() ?? Math.max(0, dimensions().width - (dimensions().width < 44 ? 9 : 13)),
      terminalWidth: dimensions().width,
      agent: props.agent ?? "",
      auto: props.auto,
      model: props.model,
      provider: props.provider,
      variant: props.variant,
      meter: props.strength !== undefined,
      limit: props.limit?.text,
      network: props.network,
    })
  })

  return (
    <box
      flexDirection="row"
      gap={1}
      flexGrow={1}
      flexShrink={1}
      minWidth={0}
      onSizeChange={function (this: BoxRenderable) {
        setMeasured(this.width)
      }}
    >
      <Show
        when={(props.mode === "shell" || props.agent) && (layout().agent || layout().model)}
        fallback={<box height={1} />}
      >
        <Show when={layout().agent}>
          {(agent) => <text fg={fade(props.highlight, props.agentAlpha)}>{agent()}</text>}
        </Show>
        <Show when={props.mode === "normal" && layout().auto}>
          <text fg={fade(theme.text.muted, props.agentAlpha)}>auto</text>
        </Show>
        <Show when={props.mode === "normal" && layout().model}>
          <box flexDirection="row" gap={1} flexGrow={1} flexShrink={1} minWidth={0}>
            <Show when={layout().agent}>
              <text fg={fade(theme.text.muted, props.modelAlpha)}>·</text>
            </Show>
            <text
              flexShrink={1}
              minWidth={0}
              wrapMode="none"
              truncate
              attributes={TextAttributes.BOLD}
              onMouseUp={() => props.onModel?.()}
              fg={fade(props.muted ? theme.text.muted : theme.text.base, props.modelAlpha)}
            >
              {layout().model}
            </text>
            <Show when={layout().provider}>
              {(provider) => (
                <text flexShrink={0} fg={fade(theme.text.muted, props.modelAlpha)}>
                  {provider()}
                </text>
              )}
            </Show>
            <Show when={layout().variant}>
              {(variant) => (
                <>
                  <text flexShrink={0} fg={fade(theme.text.muted, props.variantAlpha)}>
                    ·
                  </text>
                  <Show when={layout().meter}>
                    <text
                      flexShrink={0}
                      fg={fade(theme.text.muted, props.variantAlpha)}
                      onMouseUp={() => props.onVariant?.()}
                    >
                      <span style={{ fg: fade(theme.text.feedback.warning.base, props.variantAlpha) }}>
                        {"━".repeat(knob()) + "●"}
                      </span>
                      {"─".repeat(METER - 1 - knob())}
                    </text>
                  </Show>
                  <text
                    flexShrink={0}
                    onMouseUp={() => props.onVariant?.()}
                    fg={fade(theme.text.feedback.warning.base, props.variantAlpha)}
                    attributes={TextAttributes.BOLD}
                  >
                    {variant()}
                  </text>
                </>
              )}
            </Show>
            <Show when={layout().limit ? props.limit : undefined}>
              {(limit) => (
                <text
                  flexShrink={0}
                  marginLeft={1}
                  wrapMode="none"
                  fg={fade(limit().danger ? theme.text.feedback.error.base : theme.text.muted, props.modelAlpha)}
                >
                  {limit().text}
                </text>
              )}
            </Show>
            <Show when={props.network}>
              {(network) => (
                <text flexShrink={0} wrapMode="none" onMouseUp={() => props.onNetwork?.()}>
                  <span style={{ fg: fade(theme.text.muted, props.modelAlpha) }}>· </span>
                  <span
                    style={{
                      fg: fade(network() === "local" ? theme.text.base : theme.text.muted, props.modelAlpha),
                      bold: network() === "local",
                    }}
                  >
                    {network()}
                  </span>
                </text>
              )}
            </Show>
          </box>
        </Show>
      </Show>
    </box>
  )
}

function fade(color: RGBA, alpha: number) {
  return RGBA.fromValues(color.r, color.g, color.b, color.a * alpha)
}

type Layout = {
  agent?: string
  auto?: boolean
  model: string
  provider?: string
  variant?: string
  meter?: boolean
  limit?: string
  network?: string
}

function promptMetadataLayout(input: {
  width: number
  terminalWidth: number
  agent: string
  auto?: boolean
  model: string
  provider: string
  variant?: string
  meter?: boolean
  limit?: string
  network?: string
}) {
  const agent = input.terminalWidth < 44 ? undefined : input.agent
  const provider = input.terminalWidth < 44 ? "" : input.provider
  const limit = input.limit
  const selection = { variant: input.variant, limit, network: input.network }
  const candidates: Layout[] = [
    { agent, auto: input.auto, model: input.model, provider, meter: input.meter, ...selection },
    { agent, model: input.model, provider, meter: input.meter, ...selection },
    { agent, model: input.model, meter: input.meter, ...selection },
    { agent, model: input.model, ...selection },
  ]
  const fit = candidates.find((candidate) => stringWidth(text(candidate)) <= input.width)
  if (fit) return fit

  const prefix = agent ? `${agent} · ` : ""
  const suffix = `${input.variant ? ` · ${input.variant}` : ""}${limit ? `  ${limit}` : ""}${input.network ? ` · ${input.network}` : ""}`
  return {
    agent,
    model: Locale.truncateWidth(
      input.model,
      Math.max(9, input.width - stringWidth(prefix) - stringWidth(suffix)),
    ).replace(/\s+…$/, "…"),
    ...selection,
  }
}

function text(input: Layout) {
  return [
    ...(input.agent ? [input.agent] : []),
    ...(input.auto ? ["auto"] : []),
    ...(input.model ? [...(input.agent ? ["·"] : []), input.model] : []),
    ...(input.provider ? [input.provider] : []),
    ...(input.variant ? ["·", ...(input.meter ? ["─".repeat(METER)] : []), input.variant] : []),
    ...(input.limit ? [` ${input.limit}`] : []),
    ...(input.network ? ["·", input.network] : []),
  ].join(" ")
}
