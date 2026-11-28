#!/usr/bin/env node
// Vendors the third-party plugin wheels declared in resources/agent-pin.json.
// Each entry either has a wheelUrl to download or relies on SRT_PLUGIN_WHEEL
// (path to a locally built srt_plugin-*.whl) so builds stay reproducible offline.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const pin = JSON.parse(readFileSync(join(root, 'resources/agent-pin.json'), 'utf-8'))
const plugins = pin.plugins ?? []

if (plugins.length === 0) {
  console.log('agent-pin.json declares no plugins, nothing to vendor')
  process.exit(0)
}

async function download(url, dest) {
  const response = await fetch(url, { redirect: 'follow' })
  if (!response.ok) throw new Error(`${url} → HTTP ${response.status}`)
  writeFileSync(dest, Buffer.from(await response.arrayBuffer()))
}

for (const plugin of plugins) {
  const dest = join(root, 'resources', plugin.wheel)
  mkdirSync(resolve(dest, '..'), { recursive: true })
  if (existsSync(dest) && !process.env.FORCE_PLUGIN_FETCH) {
    console.log(`${plugin.name} already present at ${dest}`)
    continue
  }
  const local = process.env.SRT_PLUGIN_WHEEL
  if (local) {
    copyFileSync(local, dest)
    console.log(`${plugin.name} ← ${local} (${basename(dest)})`)
  } else if (plugin.wheelUrl) {
    await download(plugin.wheelUrl, dest)
    console.log(`${plugin.name} ← ${plugin.wheelUrl}`)
  } else {
    throw new Error(
      `No wheel for ${plugin.name}. Build one (\`uv build\` in the srt-plugin repo) and pass SRT_PLUGIN_WHEEL=/path/to/${basename(dest)}`
    )
  }
}
