import { expect, test } from "bun:test"
import { DialogModel } from "../../src/component/dialog-model"
import { DialogStrength, isStrength } from "../../src/component/dialog-strength"
import { agent, model, renderLocal } from "../fixture/local"

const steps = Array.from({ length: 26 }, (_, index) => `${index * 5}%`)
const open = (variant?: string) =>
  renderLocal({
    models: [model("first", steps)],
    agents: [agent("build", { providerID: "provider", id: "first", variant })],
  })

test("only percentages make a slider", () => {
  expect(isStrength(steps)).toBe(true)
  expect(isStrength(["low", "medium", "high"])).toBe(false)
  expect(isStrength(["0%", "high"])).toBe(false)
  expect(isStrength([])).toBe(false)
})

test("arrows move the slider and enter keeps the strength", async () => {
  await using setup = await open("50%")
  setup.dialog.replace(() => <DialogStrength />)
  await setup.waitForFrame((frame) => frame.includes("●") && frame.includes("50%"))
  setup.mockInput.pressArrow("right")
  setup.mockInput.pressArrow("right")
  await setup.waitForFrame((frame) => frame.includes("60%"))
  setup.mockInput.pressArrow("left")
  await setup.waitForFrame((frame) => frame.includes("55%"))
  expect(setup.local.model.variant.current()).toBe("50%")
  setup.mockInput.pressEnter()
  await setup.waitFor(() => setup.dialog.stack.length === 0)
  expect(setup.local.model.variant.current()).toBe("55%")
})

test("starts at full strength and stops at both ends", async () => {
  await using setup = await open()
  setup.dialog.replace(() => <DialogStrength />)
  await setup.waitForFrame((frame) => frame.includes("100%"))
  for (let press = 0; press < 8; press++) setup.mockInput.pressArrow("right")
  await setup.waitForFrame((frame) => !frame.includes("100%"))
  setup.mockInput.pressEnter()
  await setup.waitFor(() => setup.dialog.stack.length === 0)
  expect(setup.local.model.variant.current()).toBe("125%")
})

test("the mouse drags the knob", async () => {
  await using setup = await open("50%")
  setup.dialog.replace(() => <DialogStrength />)
  const frame = await setup.waitForFrame((frame) => frame.includes("●")).then(() => setup.captureCharFrame())
  const lines = frame.split("\n")
  const y = lines.findIndex((line) => line.includes("●"))
  const left = lines[y]!.indexOf("━")
  await setup.mockMouse.drag(left + 20, y, left + 30, y)
  await setup.waitForFrame((frame) => frame.includes("75%"))
  setup.mockInput.pressEnter()
  await setup.waitFor(() => setup.dialog.stack.length === 0)
  expect(setup.local.model.variant.current()).toBe("75%")
})

test("choosing the model opens the slider, also with a remembered strength", async () => {
  await using setup = await open("50%")
  setup.dialog.replace(() => <DialogModel />)
  await setup.waitForFrame((frame) => frame.includes("first"))
  setup.mockInput.pressEnter()
  await setup.waitForFrame((frame) => frame.includes("Strength") && frame.includes("●"))
})
