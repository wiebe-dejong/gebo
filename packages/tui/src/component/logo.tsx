import { RGBA, TextAttributes } from "@opentui/core"
import { For, type JSX } from "solid-js"
import { useTerminalDimensions } from "../util/terminal-dimensions"
import { useTheme, useThemes } from "../context/theme"
import { tint } from "../theme/color"
import { logo, rune } from "../logo"

export function Logo() {
  const theme = useTheme()
  const dimensions = useTerminalDimensions()
  const themes = useThemes()
  const runeColor = () => RGBA.fromHex(rune[themes.mode()])
  const nameColor = () => (themes.mode() === "dark" ? RGBA.fromHex("#FFFFFF") : theme.text.base)

  const renderLine = (line: string, fg: RGBA, bold: boolean): JSX.Element[] => {
    const shadow = tint(theme.background.base, fg, 0.25)
    const attrs = bold ? TextAttributes.BOLD : undefined
    return Array.from(line).map((char) => {
      if (char === "_") {
        return (
          <text fg={fg} bg={shadow} attributes={attrs} selectable={false}>
            {" "}
          </text>
        )
      }
      if (char === "^") {
        return (
          <text fg={fg} bg={shadow} attributes={attrs} selectable={false}>
            ▀
          </text>
        )
      }
      if (char === "~") {
        return (
          <text fg={shadow} attributes={attrs} selectable={false}>
            ▀
          </text>
        )
      }
      if (char === ",") {
        return (
          <text fg={shadow} attributes={attrs} selectable={false}>
            ▄
          </text>
        )
      }
      return (
        <text fg={fg} attributes={attrs} selectable={false}>
          {char}
        </text>
      )
    })
  }

  return (
    <box>
      {dimensions().height < 12 ? null : dimensions().width < 35 ? (
        <For each={logo.left}>{(line) => <box flexDirection="row">{renderLine(line, runeColor(), false)}</box>}</For>
      ) : dimensions().width < 46 ? (
        <>
          <For each={logo.left}>{(line) => <box flexDirection="row">{renderLine(line, runeColor(), false)}</box>}</For>
          <For each={logo.right}>{(line) => <box flexDirection="row">{renderLine(line, nameColor(), false)}</box>}</For>
        </>
      ) : (
        <For each={logo.left}>
          {(line, index) => (
            <box flexDirection="row" gap={1}>
              <box flexDirection="row">{renderLine(line, runeColor(), false)}</box>
              <box flexDirection="row">{renderLine(logo.right[index()], nameColor(), false)}</box>
            </box>
          )}
        </For>
      )}
    </box>
  )
}
