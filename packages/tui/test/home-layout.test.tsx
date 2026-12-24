import { expect, test } from "bun:test"
import { RGBA } from "@opentui/core"
import { green, rune } from "../src/logo"
import { directory, json } from "./fixture/tui-client"
import { tmpdir } from "./fixture/fixture"
import { createAppFixture } from "./fixture/app"

const location = { directory, project: { id: "project", directory, canonical: directory } }

async function home(state: string) {
  const setup = await createAppFixture({
    state,
    config: { animations: false, tabs: { mode: "off" } },
    fetch: (url) => {
      if (url.pathname === "/api/location") return json(location)
      if (url.pathname === "/api/agent")
        return json({ location, data: [{ id: "build", mode: "primary", hidden: false, permissions: [] }] })
      if (url.pathname === "/api/provider") return json({ location, data: [{ id: "local", name: "Local" }] })
      if (url.pathname === "/api/model")
        return json({
          location,
          data: [
            {
              id: "glimmer",
              providerID: "local",
              name: "Glimmer Uncensored",
              variants: Array.from({ length: 26 }, (_, index) => ({ id: `${index * 5}%` })),
              cost: [],
              time: { released: 0 },
            },
          ],
        })
      return undefined
    },
  })
  await setup.ready
  return setup
}

test("Home starts at the left and shows the model with its strength", async () => {
  await using state = await tmpdir()
  await using setup = await home(state.path)
  // Without a choice the LoRA runs at full strength: 100% of a slider that ends at 125%.
  await setup.waitForFrame((frame) => frame.includes("Glimmer Uncensored Local · ━━━━━━━●── 100%"))
  const lines = setup.captureCharFrame().split("\n")
  expect(lines.find((line) => line.includes("▄▄    ▄▄"))!.search(/\S/)).toBe(2)
  expect(lines.filter((line) => line.includes("Version: test"))).toHaveLength(1)
  // The prompt ends on the last row; the frame closes with a newline.
  expect(lines.at(-2)).toContain("ctrl+p commands")
  // Under the name, right below its last row.
  const name = lines.findIndex((line) => line.includes("▀▀    ▀▀    ▀▀▀▀▀  ▀▀▀▀▀▀▀ ▀▀▀▀▀▀   ▀▀▀▀▀"))
  expect(lines[name + 1]!.indexOf("A tool for Hidden Harvest")).toBe(13)
  expect(lines[name + 2]!.indexOf("Version: test")).toBe(13)
  expect(lines.find((line) => line.includes("❯"))!.search(/\S/)).toBe(2)
  const color = (text: string) =>
    setup
      .captureSpans()
      .lines.flatMap((line) => line.spans)
      .find((span) => span.text.includes(text))
      ?.fg.toInts()
  for (const text of ["❯", "╭", "Build"]) expect(color(text)).toEqual(RGBA.fromHex(green.dark).toInts())
  const logo = setup
    .captureSpans()
    .lines.find((line) => line.spans.filter((span) => span.text.includes("█")).length > 1)!
  const blocks = logo.spans.filter((span) => span.text.includes("█"))
  expect(blocks[0]!.fg.toInts()).toEqual(RGBA.fromHex(rune.dark).toInts())
  expect(blocks.at(-1)!.fg.toInts()).toEqual([255, 255, 255, 255])
})

test("clicking the strength opens the slider, clicking the model opens the models", async () => {
  await using state = await tmpdir()
  await using setup = await home(state.path)
  await setup.waitForFrame((frame) => frame.includes("━●"))
  const click = async (text: string) => {
    const lines = setup.captureCharFrame().split("\n")
    const y = lines.findLastIndex((line) => line.includes(text))
    await setup.mockMouse.click(lines[y]!.indexOf(text) + 1, y)
  }
  await click("━●")
  await setup.waitForFrame((frame) => frame.includes("Strength") && frame.includes("adjust"))
  setup.mockInput.pressEscape()
  await setup.waitForFrame((frame) => !frame.includes("adjust"))
  await click("Glimmer")
  await setup.waitForFrame((frame) => frame.includes("Select model"))
})
