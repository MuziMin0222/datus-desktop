import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  bundledPythonFor,
  missingPayloadMessage,
  needsReinstall,
  payloadDirFor,
  payloadTriple,
  shimBinFor
} from '../../src/main/sidecar/payload'

describe('payload paths', () => {
  it('maps platform+arch to the triple used by the build script', () => {
    expect(payloadTriple('darwin', 'arm64')).toBe('darwin-arm64')
    expect(payloadTriple('darwin', 'x64')).toBe('darwin-x64')
    expect(payloadTriple('win32', 'x64')).toBe('win32-x64')
  })

  it('builds per-triple dirs under one payload root', () => {
    // 用 join 拼期望值：被测函数用的是 path.join，在 Windows runner 上得到的是反斜杠。
    expect(payloadDirFor('/res', 'win32-x64')).toBe(join('/res', 'payload', 'win32-x64'))
  })

  it('uses python.exe on windows and bin/python3 elsewhere', () => {
    expect(bundledPythonFor('/res', 'win32-x64')).toBe(join('/res', 'payload', 'win32-x64', 'python', 'python.exe'))
    expect(bundledPythonFor('/res', 'darwin-arm64')).toBe(
      join('/res', 'payload', 'darwin-arm64', 'python', 'bin', 'python3')
    )
  })

  it('puts the srt shim in <dataRoot>/bin so it is writable without admin', () => {
    expect(shimBinFor('/data')).toBe(join('/data', 'bin'))
  })

  it('says what to do when the payload is missing', () => {
    expect(missingPayloadMessage('/res/payload/win32-x64')).toContain('安装包缺少离线 payload')
    expect(missingPayloadMessage('/res/payload/win32-x64')).toContain('/res/payload/win32-x64')
  })
})

describe('needsReinstall', () => {
  const pin = {
    datusAgentVersion: '0.4.9',
    offline: { wheels: 'payload/<triple>/wheels' },
    plugins: [{ name: 'srt', wheel: 'payload/<triple>/wheels/srt_plugin-0.1.0-py3-none-any.whl' }]
  }
  const marker = (over: Record<string, unknown> = {}) => ({ ...pin, payloadRevision: 'rev1', ...over })

  it('no marker means fresh install', () => {
    expect(needsReinstall(undefined, pin, 'rev1')).toBe(true)
  })

  it('same version + same revision + same plugins means reuse', () => {
    expect(needsReinstall(marker(), pin, 'rev1')).toBe(false)
  })

  it('reinstalls when the dependency closure changed but the version did not', () => {
    // offline 是常量模板，比它永远相等；真正能发现「换了内容」的是 lock 指纹。
    expect(needsReinstall(marker(), pin, 'rev2')).toBe(true)
  })

  it('reinstalls when a plugin wheel path changed', () => {
    const newer = { ...pin, plugins: [{ name: 'srt', wheel: 'payload/<triple>/wheels/srt_plugin-0.1.1-py3-none-any.whl' }] }
    expect(needsReinstall(marker(), newer, 'rev1')).toBe(true)
  })

  it('reinstalls when the agent version changed', () => {
    expect(needsReinstall(marker(), { ...pin, datusAgentVersion: '0.5.0' }, 'rev1')).toBe(true)
  })

  it('ignores offline path strings, they never change between builds', () => {
    const other = { ...pin, offline: { wheels: 'payload/<triple>/wheels' } }
    expect(needsReinstall(marker(), other, 'rev1')).toBe(false)
  })
})
