import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { shimContent, shouldReplaceShim } from '../../src/main/sidecar/shim'

describe('srt shim', () => {
  it('quotes an interpreter path containing spaces', () => {
    expect(shimContent('/App Data/python', 'sh')).toContain('exec "/App Data/python" -m srt_plugin.cli "$@"')
  })

  it('refuses to clobber a foreign srt already on PATH', () => {
    const dir = mkdtempSync(join(tmpdir(), 'shim-'))
    const target = join(dir, 'srt')
    writeFileSync(target, '#!/bin/sh\necho other-tool\n')
    expect(shouldReplaceShim(readFileSync(target, 'utf-8'))).toBe(false)
    writeFileSync(target, shimContent('/py', 'sh'))
    expect(shouldReplaceShim(readFileSync(target, 'utf-8'))).toBe(true)
  })
})
