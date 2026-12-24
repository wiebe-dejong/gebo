import { Plugin } from "@opencode/plugin/tui"
import { createMemo, createSignal, For, Match, Show, Switch } from "solid-js"
import { contextUsage, formatContextUsage } from "../../util/session"
import { useTerminalDimensions } from "../../util/terminal-dimensions"
import { TextAttributes } from "@opentui/core"
import { useInteractivity } from "../../context/interactivity"
import { stringWidth } from "../../util/string-width"
import { createGoal, GoalStatus } from "./goal"
import { busyCounts, busyTab } from "../../routes/session/composer/tabs"
import { useConfig } from "../../config"
import { createMemoryUsage, type MemoryUsage } from "../../util/memory"

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})

const METER = 8

/** A value in the footer; with a meter it also shows, room permitting, its name and a bar filled to `fraction`. */
type Item = { text: string; meter?: { label: string; fraction: number } }

export function PromptFooter(props: {
  context: Plugin.Context
  sessionID?: string
  mode: "normal" | "shell"
  showDetails: boolean
  hints?: boolean
  memory?: MemoryUsage
}) {
  const dimensions = useTerminalDimensions()
  const [liveHovered, setLiveHovered] = createSignal(false)
  const counts = createMemo(() =>
    props.sessionID
      ? busyCounts({ data: props.context.data, sessionID: props.sessionID, location: props.context.location })
      : { scripts: 0, images: 0, videos: 0, subagents: 0, shells: 0 },
  )
  const scripts = createMemo(() => label(counts().scripts, "script"))
  const images = createMemo(() => label(counts().images, "image"))
  const videos = createMemo(() => label(counts().videos, "video"))
  const subagents = createMemo(() => label(counts().subagents, "subagent"))
  const shells = createMemo(() => label(counts().shells, "shell"))
  const status = createMemo(() => {
    const memory = memoryItem(props.memory)
    const session = props.sessionID ? props.context.data.session.get(props.sessionID) : undefined
    if (!props.sessionID || !session) return { core: memory, extras: [] as Item[] }
    const usage = contextUsage(
      props.context.data.session.message.list(props.sessionID),
      props.context.data.location.model.list(session.location),
      session.revert?.messageID,
    )
    const totalCost = props.context.data.session.cost(props.sessionID)
    const subagentCost = session.parentID ? 0 : Math.max(0, totalCost - (session.cost ?? 0))
    const core: Item[] = [
      ...(usage
        ? [
            {
              text: formatContextUsage(usage.tokens, usage.percent),
              meter: usage.percent === undefined ? undefined : { label: "context", fraction: usage.percent / 100 },
            },
          ]
        : []),
      ...memory,
      ...(totalCost > 0 ? [{ text: money.format(totalCost) }] : []),
    ]
    const extras = [
      usage?.cacheHitPercent !== undefined && !usage.coldStart ? `${usage.cacheHitPercent}% cache` : undefined,
      subagentCost > 0 ? `${money.format(subagentCost)} sub` : undefined,
    ]
      .filter((item): item is string => Boolean(item))
      .map((text): Item => ({ text }))
    return { core, extras }
  })
  const live = createMemo(() =>
    [scripts(), images(), videos(), subagents(), shells()].filter((item): item is string => Boolean(item)),
  )
  const goal = createGoal(props.context, () => props.sessionID)
  // Prompt hints read as disabled while the session does not own input, e.g. while a side panel is focused.
  const interactive = useInteractivity()
  const shortcut = (id: string) => props.context.keymap.shortcuts(id)[0]
  const layout = createMemo(() => {
    const hints = props.hints !== false
    const command = hints ? shortcut("command.palette.show") : undefined
    const items = status()
    if (items.core.length === 0 && items.extras.length === 0)
      return { usage: [] as Item[], shortcuts: hints && dimensions().width >= 44 }
    const fit = promptFooterLayout({
      width: Math.max(0, dimensions().width - 8),
      core: items.core,
      extras: items.extras,
      shortcuts: command ? [`${command} commands`] : [],
    })
    // Before a session starts the memory yields to the commands hint, the only guidance on a narrow Home.
    if (!props.sessionID && command && !fit.shortcuts) return { usage: [] as Item[], shortcuts: true }
    return fit
  })

  const agentsHint = () => (
    <text
      fg={interactive() ? props.context.theme.text.base : props.context.theme.text.action.primary.disabled}
      attributes={interactive() ? 0 : TextAttributes.DIM}
      flexShrink={0}
    >
      {shortcut("agent.cycle")} <span style={interactive() ? { fg: props.context.theme.text.muted } : {}}>agents</span>
    </text>
  )

  return (
    <Switch>
      <Match when={props.mode === "normal"}>
        <Switch>
          <Match when={goal() || live().length > 0 || status().core.length > 0 || status().extras.length > 0}>
            <box flexDirection="row" flexShrink={props.showDetails && layout().usage.length > 0 ? 0 : 1} minWidth={0}>
              <Show when={live().length > 0}>
                <box
                  flexShrink={0}
                  onMouseOver={() => setLiveHovered(true)}
                  onMouseOut={() => setLiveHovered(false)}
                  onMouseUp={() => props.context.keymap.dispatch("session.child.first", busyTab(counts()))}
                >
                  <text
                    fg={liveHovered() ? props.context.theme.text.base : props.context.theme.text.muted}
                    wrapMode="none"
                  >
                    <Show when={shortcut("session.child.first")}>
                      {(value) => <span style={{ fg: props.context.theme.text.base }}>{value()} </span>}
                    </Show>
                    {live().join(" · ")}
                  </text>
                </box>
              </Show>
              <Show when={props.sessionID && goal()}>
                <Show when={live().length > 0}>
                  <text fg={props.context.theme.text.muted} wrapMode="none" flexShrink={0}>
                    {" · "}
                  </text>
                </Show>
                <GoalStatus context={props.context} sessionID={props.sessionID ?? ""} goal={goal} />
              </Show>
              <Show when={props.showDetails && layout().usage.length > 0}>
                <text fg={props.context.theme.text.muted} wrapMode="none" flexShrink={0}>
                  <Show when={live().length > 0 || goal()}> · </Show>
                  <For each={layout().usage}>
                    {(item, index) => (
                      <>
                        {index() > 0 ? " · " : ""}
                        <Show when={item.meter}>
                          {(meter) => (
                            <>
                              {meter().label}{" "}
                              <span style={{ fg: meterColor(props.context, meter().fraction) }}>
                                {"━".repeat(filled(meter().fraction))}
                              </span>
                              {"─".repeat(METER - filled(meter().fraction))}{" "}
                            </>
                          )}
                        </Show>
                        {item.text}
                      </>
                    )}
                  </For>
                </text>
              </Show>
            </box>
          </Match>
          <Match when={props.showDetails && layout().shortcuts}>{agentsHint()}</Match>
        </Switch>
        <Show when={!props.sessionID && props.showDetails && layout().usage.length > 0 && dimensions().width >= 100}>
          {agentsHint()}
        </Show>
        <Show when={props.showDetails && layout().shortcuts}>
          <text
            fg={interactive() ? props.context.theme.text.base : props.context.theme.text.action.primary.disabled}
            attributes={interactive() ? 0 : TextAttributes.DIM}
            wrapMode="none"
            flexShrink={0}
          >
            {shortcut("command.palette.show")}{" "}
            <span style={interactive() ? { fg: props.context.theme.text.muted } : {}}>commands</span>
          </text>
        </Show>
      </Match>
      <Match when={props.mode === "shell"}>
        <text fg={props.context.theme.text.base} flexShrink={0}>
          esc{" "}
          <span style={{ fg: props.context.theme.text.muted }}>
            {dimensions().width < 44 ? "shell" : "exit shell mode"}
          </span>
        </text>
      </Match>
    </Switch>
  )
}

export default Plugin.define({
  id: "opencode.prompt.footer",
  setup(context) {
    context.ui.slot({
      append: "prompt.footer",
      render: (props) => {
        const config = useConfig().data
        const memory = createMemoryUsage()
        return (
          <PromptFooter
            context={context}
            sessionID={props.sessionID}
            mode={props.mode}
            showDetails={props.showDetails}
            hints={config.prompt?.hints}
            memory={memory()}
          />
        )
      },
    })
  },
})

function promptFooterLayout(input: { width: number; core: Item[]; extras: Item[]; shortcuts: string[] }) {
  const shortcuts = input.shortcuts.join(" · ")
  const available = Math.max(0, input.width - Math.min(28, Math.floor(input.width / 2)))
  // Progressively shed lower-priority extras (subagent breakdown, cache %) before hiding core context & cost.
  const candidates: Item[][] = []
  for (let keep = input.extras.length; keep >= 0; keep--) {
    const items = [...input.core, ...input.extras.slice(0, keep)]
    if (items.length > 0) candidates.push(items)
  }
  const fits = (items: Item[], withShortcuts: boolean) =>
    stringWidth([...items.map(itemText), ...(withShortcuts ? [shortcuts] : [])].join(" · ")) <= available
  // The shortcut hints go before the bars, and the bars before the values.
  for (const options of [candidates, candidates.map((items) => items.map((item): Item => ({ text: item.text })))]) {
    for (const withShortcuts of shortcuts ? [true, false] : [false]) {
      const items = options.find((items) => fits(items, withShortcuts))
      if (items) return { usage: items, shortcuts: withShortcuts }
    }
  }
  if (shortcuts && stringWidth(shortcuts) <= available) return { usage: [], shortcuts: true }
  return { usage: [], shortcuts: false }
}

function itemText(item: Item) {
  return item.meter ? `${item.meter.label} ${"─".repeat(METER)} ${item.text}` : item.text
}

function memoryItem(memory: MemoryUsage | undefined): Item[] {
  if (!memory) return []
  const gb = (bytes: number) => Math.round(bytes / 1024 ** 3)
  return [
    {
      text: `${gb(memory.used)}/${gb(memory.total)} GB`,
      meter: { label: "memory", fraction: memory.used / memory.total },
    },
  ]
}

/** Shows at least one filled cell, and all of them only when nearly full. */
function filled(fraction: number) {
  return Math.min(METER, Math.max(1, Math.round(fraction * METER)))
}

function meterColor(context: Plugin.Context, fraction: number) {
  if (fraction >= 0.95) return context.theme.text.feedback.error.base
  if (fraction >= 0.8) return context.theme.text.feedback.warning.base
  return context.theme.text.base
}

function label(count: number, noun: string) {
  return count ? `${count} ${noun}${count === 1 ? "" : "s"}` : undefined
}
