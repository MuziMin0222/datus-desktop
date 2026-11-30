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
    expect(payloadDirFor('/res', 'win32-x64')).toBe('/res/payload/win32-x64')
  })

  it('uses python.exe on windows and bin/python3 elsewhere', () => {
    expect(bundledPythonFor('/res', 'win32-x64')).toBe('/res/payload/win32-x64/python/python.exe')
    expect(bundledPythonFor('/res', 'darwin-arm64')).toBe('/res/payload/darwin-arm64/python/bin/python3')
  })

  it('puts the srt shim in <dataRoot>/bin so it is writable without admin', () => {
    expect(shimBinFor('/data')).toBe('/data/bin')
  })

  it('says what to do when the payload is missing', () => {
    expect(missingPayloadMessage('/res/payload/win32-x64')).toContain('安装包缺少离线 payload')
    expect(missingPayloadMessage('/res/payload/win32-x64')).toContain('/res/payload/win32-x64')
  })

  it('reinstalls when the payload changed even if the version did not', () => {
    const pin = { datusAgentVersion: '0.4.9', offline: { wheels: 'payload/a/wheels' } }
    expect(needsReinstall({ ...pin, offline: { wheels: 'payload/a/wheels' } }, pin)).toBe(false)
    expect(needsReinstall({ ...pin, offline: { wheels: 'payload/b/wheels' } }, pin)).toBe(true)
    expect(needsReinstall(undefined, pin)).toBe(true)
  })
})
