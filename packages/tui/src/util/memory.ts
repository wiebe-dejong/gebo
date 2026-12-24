import { execFile } from "node:child_process"
import { totalmem } from "node:os"
import { createSignal, onCleanup } from "solid-js"

export type MemoryUsage = { readonly used: number; readonly total: number }

/** Memory in use as Activity Monitor counts it: apps, wired (where a loaded local model sits) and compressed. */
export function parseVmStat(output: string) {
  const page = Number(/page size of (\d+) bytes/.exec(output)?.[1])
  const pages = (name: string) => Number(new RegExp(`^${name}:\\s+(\\d+)`, "m").exec(output)?.[1])
  const used =
    (pages("Anonymous pages") -
      pages("Pages purgeable") +
      pages("Pages wired down") +
      pages("Pages occupied by compressor")) *
    page
  return Number.isFinite(used) ? used : undefined
}

/** The Mac's memory, read every few seconds; undefined on other systems. */
export function createMemoryUsage() {
  const [usage, setUsage] = createSignal<MemoryUsage>()
  if (process.platform !== "darwin") return usage
  const read = () =>
    execFile("/usr/bin/vm_stat", (error, output) => {
      const used = error ? undefined : parseVmStat(output)
      setUsage(used === undefined ? undefined : { used, total: totalmem() })
    })
  read()
  const timer = setInterval(read, 5000)
  onCleanup(() => clearInterval(timer))
  return usage
}
