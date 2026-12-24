import { expect, test } from "bun:test"
import { parseVmStat } from "../../src/util/memory"

test("memory in use counts apps, wired and compressed pages, not caches", () => {
  const output = `Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                                     9233.
Pages wired down:                            1479246.
Pages purgeable:                                4028.
File-backed pages:                            265246.
Anonymous pages:                              142605.
Pages stored in compressor:                   344852.
Pages occupied by compressor:                 142946.
`
  expect(parseVmStat(output)).toBe((142605 - 4028 + 1479246 + 142946) * 16384)
  expect(parseVmStat("")).toBeUndefined()
})
