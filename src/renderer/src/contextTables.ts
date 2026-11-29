import { apiGet } from './api/client'

export interface TableContext {
  datasource: string
  catalog?: string
  database?: string
  schema?: string
  table: string
  path: string
  namespace: string
}

interface DatasourceSummary {
  name: string
  type: string
  is_current: boolean
}

interface DatasourceListData {
  datasources: DatasourceSummary[]
}

interface CatalogObject {
  name: string
  kind: 'table' | 'view' | 'materialized_view' | string
}

interface DatabaseInfo {
  name: string
  catalog_name?: string | null
  schema_name?: string | null
  objects?: CatalogObject[] | null
  objects_error?: string | null
  tables?: string[] | null
  error?: string | null
}

interface CatalogListData {
  databases: DatabaseInfo[]
}

function contextFromRow(datasource: string, database: DatabaseInfo, table: string): TableContext {
  const catalog = database.catalog_name || undefined
  const databaseName = database.name || undefined
  const schema = database.schema_name || undefined
  const path = [catalog, databaseName, schema, table].filter(Boolean).join('.')
  const namespace = [datasource, catalog, databaseName, schema].filter(Boolean).join(' / ')
  return {
    datasource,
    catalog,
    database: databaseName,
    schema,
    table,
    path: path || table,
    namespace
  }
}

export async function loadTableContexts(baseUrl: string): Promise<{ tables: TableContext[]; errors: string[] }> {
  const result = await apiGet<DatasourceListData>(baseUrl, '/api/v1/config/datasources')
  const errors: string[] = []
  const tables = new Map<string, TableContext>()

  await Promise.all(
    (result.datasources ?? []).map(async (datasource) => {
      try {
        const catalog = await apiGet<CatalogListData>(
          baseUrl,
          `/api/v1/catalog/list?datasource_id=${encodeURIComponent(datasource.name)}`,
          { signal: AbortSignal.timeout(35_000) }
        )
        for (const database of catalog.databases ?? []) {
          const objectNames = database.objects == null ? database.tables ?? [] : database.objects.map((object) => object.name)
          for (const table of objectNames) {
            const item = contextFromRow(datasource.name, database, table)
            tables.set(`${item.datasource}\u0000${item.path}`, item)
          }
          for (const listingError of [database.error, database.objects_error]) {
            if (listingError) errors.push(`${datasource.name}: ${listingError}`)
          }
        }
      } catch (cause) {
        errors.push(`${datasource.name}: ${cause instanceof Error ? cause.message : String(cause)}`)
      }
    })
  )

  return {
    tables: [...tables.values()].sort(
      (left, right) => left.datasource.localeCompare(right.datasource) || left.path.localeCompare(right.path)
    ),
    errors
  }
}
