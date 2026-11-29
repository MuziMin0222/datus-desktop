import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadTableContexts } from '../../src/renderer/src/contextTables'

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ success: status < 400, data }), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

function stubCatalog(databases: unknown[]): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input))
      if (url.pathname === '/api/v1/config/datasources') {
        return jsonResponse({ datasources: [{ name: 'demo', type: 'sqlite', is_current: true }] })
      }
      if (url.pathname === '/api/v1/catalog/list') {
        return jsonResponse({ databases, total_count: databases.length, current_datasource: 'demo' })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('loadTableContexts', () => {
  it('loads table and view names from upstream objects', async () => {
    stubCatalog([
      {
        name: 'main',
        catalog_name: 'memory',
        schema_name: null,
        objects: [
          { name: 'schools', kind: 'table' },
          { name: 'school_view', kind: 'view' },
          { name: 'school_mv', kind: 'materialized_view' }
        ]
      }
    ])

    const result = await loadTableContexts('http://backend.test')

    expect(result.tables.map((table) => table.path)).toEqual(['memory.main.school_mv', 'memory.main.school_view', 'memory.main.schools'])
    expect(result.errors).toEqual([])
  })

  it('does not fall back to legacy tables when upstream returns an empty objects list', async () => {
    stubCatalog([{ name: 'main', objects: [], tables: ['stale_table'] }])

    const result = await loadTableContexts('http://backend.test')

    expect(result.tables).toEqual([])
    expect(result.errors).toEqual([])
  })

  it('reads legacy tables when objects is absent', async () => {
    stubCatalog([{ name: 'main', tables: ['legacy_table'] }])

    const result = await loadTableContexts('http://backend.test')

    expect(result.tables.map((table) => table.path)).toEqual(['main.legacy_table'])
    expect(result.errors).toEqual([])
  })

  it('keeps available objects and reports a partial objects_error', async () => {
    stubCatalog([
      {
        name: 'main',
        objects: [{ name: 'schools', kind: 'table' }],
        objects_error: 'views unavailable'
      }
    ])

    const result = await loadTableContexts('http://backend.test')

    expect(result.tables.map((table) => table.table)).toEqual(['schools'])
    expect(result.errors).toEqual(['demo: views unavailable'])
  })

  it('reports an unavailable object listing without inventing tables', async () => {
    stubCatalog([{ name: 'main', objects: [], error: 'connection lost' }])

    const result = await loadTableContexts('http://backend.test')

    expect(result.tables).toEqual([])
    expect(result.errors).toEqual(['demo: connection lost'])
  })
})
