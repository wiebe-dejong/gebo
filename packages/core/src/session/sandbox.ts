export * as SessionSandbox from "./sandbox.js"

// Tools not listed here, such as MCP and web tools, could send something off this Mac.
const LOCAL_TOOLS = new Set([
  "cancel",
  "cd",
  "edit",
  "glob",
  "grep",
  "patch",
  "question",
  "read",
  "shell",
  "skill",
  "subagent",
  "todowrite",
  "wait",
  "write",
])

export const allowsTool = (name: string) => LOCAL_TOOLS.has(name)

// The last three rules close ways around the network rules: other apps, and Gebo's own server.
const PROFILE = `(version 1)
(allow default)
(deny network*)
(allow network-bind network-inbound (local ip "localhost:*"))
(allow network-outbound (remote ip "localhost:*"))
(deny lsopen)
(deny appleevent-send)
(deny mach-lookup (global-name "com.apple.coreservices.appleevents"))
(deny process-exec (literal "/usr/bin/osascript"))
(deny file-read* (regex #"/opencode/service[^/]*\\.json$"))`

/** Runs a command where only this Mac is reachable. */
export const wrap = (shell: string, args: readonly string[]) => ({
  shell: "/usr/bin/sandbox-exec",
  args: ["-p", PROFILE, shell, ...args],
})
