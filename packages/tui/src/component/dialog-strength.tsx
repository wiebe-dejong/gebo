import { TextAttributes, type BoxRenderable, type MouseEvent } from "@opentui/core"
import { createSignal } from "solid-js"
import { Keymap } from "../context/keymap"
import { useLocal } from "../context/local"
import { useTheme } from "../context/theme"
import { DialogHeader, DialogLayout, useDialog } from "../ui/dialog"

const TRACK = 51

/** Whether a model's variants are all percentages, such as LoRA strengths, and so fit on a slider. */
export function isStrength(variants: readonly string[]) {
  return variants.length > 1 && variants.every((variant) => /^\d+%$/.test(variant))
}

/** The strength in use. Without a choice the server applies the LoRA at full strength. */
export function currentStrength(variants: readonly string[], current: string | undefined) {
  if (current && variants.includes(current)) return current
  return variants.includes("100%") ? "100%" : variants.toSorted((a, b) => parseInt(a) - parseInt(b)).at(-1)!
}

export function DialogStrength() {
  const local = useLocal()
  const dialog = useDialog()
  const theme = useTheme().surface("dialog")
  const steps = local.model.variant.list().toSorted((a, b) => parseInt(a) - parseInt(b))
  const last = steps.length - 1
  const [index, setIndex] = createSignal(steps.indexOf(currentStrength(steps, local.model.variant.current())))
  const knob = () => Math.round((index() / last) * (TRACK - 1))
  const label = () => steps[index()]!
  const move = (to: number) => setIndex(Math.max(0, Math.min(last, to)))
  const save = () => {
    local.model.variant.set(label())
    dialog.clear()
  }
  let track!: BoxRenderable
  const drag = (event: MouseEvent) => move(Math.round(((event.x - track.x) / (TRACK - 1)) * last))

  Keymap.createLayer(() => ({
    mode: "modal",
    commands: [
      { bind: "left", title: "Lower strength", group: "Dialog", run: () => move(index() - 1) },
      { bind: "right", title: "Higher strength", group: "Dialog", run: () => move(index() + 1) },
      { bind: "home", title: "Lowest strength", group: "Dialog", run: () => move(0) },
      { bind: "end", title: "Highest strength", group: "Dialog", run: () => move(last) },
      { bind: "return", title: "Use strength", group: "Dialog", run: save },
    ],
  }))

  return (
    <DialogLayout
      header={<DialogHeader title="Strength" />}
      footer={{
        actions: {
          secondary: [{ title: "adjust", key: "←/→" }],
          primary: [{ title: "use", key: "enter", onTrigger: save }],
        },
      }}
    >
      <box ref={track} width={TRACK} alignSelf="center" onMouseDown={drag} onMouseDrag={drag}>
        <text
          fg={theme.text.base}
          attributes={TextAttributes.BOLD}
          marginLeft={Math.max(0, Math.min(TRACK - label().length, knob() - Math.floor(label().length / 2)))}
        >
          {label()}
        </text>
        <text fg={theme.text.muted}>
          <span style={{ fg: theme.text.formfield.selected }}>{"━".repeat(knob()) + "●"}</span>
          {"─".repeat(TRACK - 1 - knob())}
        </text>
        <box flexDirection="row" justifyContent="space-between">
          <text fg={theme.text.muted}>{steps[0]}</text>
          <text fg={theme.text.muted}>{steps[last]}</text>
        </box>
      </box>
    </DialogLayout>
  )
}
