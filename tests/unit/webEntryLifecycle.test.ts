import { describe, expect, it, vi } from 'vitest'

// paths 依赖 electron 的 app，单测里必须假掉；start() 内部是动态 import 同一个模块 id。
vi.mock('../../src/main/sidecar/paths', () => ({
  paths: () => ({ uvPath: '/usr/bin/uv' }),
  webchatDir: () => '/tmp/nowhere-webchat'
}))

import { WebEntry } from '../../src/main/sidecar/webEntry'

describe('WebEntry', () => {
  it('起不来时收掉子进程并抛错，不留 running:true 的空壳', async () => {
    const lines: string[] = []
    const entry = new WebEntry((line) => lines.push(line))

    // /bin/sh 拿到 -m 这种参数会立刻退出 —— 正好走「子进程没了」这条真实分支。
    await expect(entry.start('/bin/sh', '/tmp/missing/agent.yml', '/tmp')).rejects.toThrow()

    expect(entry.status()).toEqual({ running: false, port: null, url: null })
    expect(lines.some((line) => line.includes('web entry exited'))).toBe(true)
  }, 30_000)
})
