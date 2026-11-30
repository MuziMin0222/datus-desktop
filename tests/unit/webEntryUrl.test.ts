import { describe, expect, it } from 'vitest'

import { firstFreePort, lanUrlFor } from '../../src/main/sidecar/webEntry'

describe('lanUrlFor', () => {
  it('prefers the first non-internal IPv4', () => {
    const url = lanUrlFor(7000, [
      { address: '127.0.0.1', family: 'IPv4', internal: true },
      { address: '10.99.190.7', family: 'IPv4', internal: false }
    ] as never)
    expect(url).toBe('http://10.99.190.7:7000')
  })

  it('falls back to 127.0.0.1 when every interface is internal', () => {
    expect(lanUrlFor(7000, [{ address: '127.0.0.1', family: 'IPv4', internal: true }] as never)).toBe(
      'http://127.0.0.1:7000'
    )
  })

  it('walks the port range until one is free', () => {
    const taken = new Set([7000, 7001])
    expect(firstFreePort([7000, 7001, 7002], (port) => !taken.has(port))).toBe(7002)
  })

  it('gives up with a readable error when every port is taken', () => {
    expect(() => firstFreePort([7000, 7001], () => false)).toThrow('7000-7001')
  })
})
