import { SessionSandbox } from "@opencode/core/session/sandbox"
import { SessionNetwork } from "@opencode/schema/session-network"
import { expect, test } from "bun:test"
import { mkdir, mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

const run = async (command: string) => {
  const { shell, args } = SessionSandbox.wrap("/bin/sh", ["-c", command])
  const child = Bun.spawn([shell, ...args], { stdout: "pipe", stderr: "ignore" })
  const output = await new Response(child.stdout).text()
  return { output: output.trim(), exit: await child.exited }
}

test("only models on this Mac are local", () => {
  const local = (id: string, baseURL?: string) => SessionNetwork.isLocalModel({ id, baseURL })
  expect(local("a", "http://127.0.0.1:8089/v1")).toBe(true)
  expect(local("a", "http://localhost/v1")).toBe(true)
  expect(local("a", "https://api.example.com/v1")).toBe(false)
  expect(local("a", "http://127.0.0.1.example.com/v1")).toBe(false)
  expect(local("gpt-oss:120b-cloud", "http://127.0.0.1:11434/v1")).toBe(false)
  expect(local("a")).toBe(false)
})

test.skipIf(process.platform !== "darwin")("a sandboxed command reaches this Mac and nothing else", async () => {
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("reached") })
  expect((await run(`curl -sm 3 http://127.0.0.1:${server.port}`)).output).toBe("reached")
  // An address reserved for documentation: refused at once (7) in the sandbox, a timeout (28) or no route outside it.
  expect((await run("curl -sm 3 http://192.0.2.1; nc -z -u -w 1 192.0.2.1 53 && echo sent")).output).toBe("")
  expect((await run("curl -sm 3 -w '%{errormsg}' http://192.0.2.1")).exit).toBe(7)
  await server.stop(true)

  expect((await run("osascript -e 1")).exit).not.toBe(0)
  const directory = path.join(await mkdtemp(path.join(tmpdir(), "gebo-")), "opencode")
  await mkdir(directory)
  await Bun.write(path.join(directory, "service-fork.json"), "secret")
  await Bun.write(path.join(directory, "other.json"), "fine")
  expect((await run(`cat ${directory}/service-fork.json`)).output).toBe("")
  expect((await run(`cat ${directory}/other.json`)).output).toBe("fine")
})
