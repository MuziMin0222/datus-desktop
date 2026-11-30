import { describe, expect, it } from 'vitest'

import { mergeUserPath } from '../../src/main/sidecar/userPath'

describe('mergeUserPath', () => {
  it('appends a dir once', () => {
    expect(mergeUserPath('/usr/bin', '/home/u/.app/bin', 'darwin')).toBe('/usr/bin:/home/u/.app/bin')
  })

  it('is idempotent and case-insensitive on windows', () => {
    const once = mergeUserPath('C:\\Windows;C:\\App\\Bin', 'c:\\app\\bin', 'win32')
    expect(once).toBe('C:\\Windows;C:\\App\\Bin')
  })

  it('keeps an existing path unchanged when already present', () => {
    expect(mergeUserPath('/a:/b', '/a', 'darwin')).toBe('/a:/b')
  })

  it('survives spaces and non-ascii directories', () => {
    expect(mergeUserPath('C:\\Windows', 'C:\\Users\\张 三\\AppData\\Datus\\bin', 'win32')).toBe(
      'C:\\Windows;C:\\Users\\张 三\\AppData\\Datus\\bin'
    )
  })
})
