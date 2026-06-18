import type { PGlite } from '@electric-sql/pglite'

export interface ColumnInfo {
  name: string
  dataType: string
  nullable: boolean
  default: string | null
  isPrimaryKey: boolean
}

export interface TableInfo {
  schema: string
  name: string
  columns: ColumnInfo[]
  rowCount: number
}

export interface SchemaInfo {
  name: string
  tables: TableInfo[]
}

const SCHEMA_FILTER = `nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')`

export async function listSchemas(db: PGlite): Promise<string[]> {
  const res = await db.query<{ nspname: string }>(
    `SELECT nspname FROM pg_namespace WHERE ${SCHEMA_FILTER} ORDER BY nspname;`,
  )
  return res.rows.map((r) => r.nspname)
}

export async function listColumns(
  db: PGlite,
  schema: string,
  table: string,
): Promise<ColumnInfo[]> {
  const res = await db.query<{
    column_name: string
    data_type: string
    is_nullable: string
    column_default: string | null
    is_pk: boolean
  }>(
    `SELECT
        c.column_name,
        CASE
          WHEN c.data_type = 'USER-DEFINED' THEN c.udt_name
          ELSE c.data_type
        END AS data_type,
        c.is_nullable,
        c.column_default,
        EXISTS (
          SELECT 1
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
           AND tc.table_schema = kcu.table_schema
          WHERE tc.constraint_type = 'PRIMARY KEY'
            AND tc.table_schema = c.table_schema
            AND tc.table_name = c.table_name
            AND kcu.column_name = c.column_name
        ) AS is_pk
      FROM information_schema.columns c
      WHERE c.table_schema = $1 AND c.table_name = $2
      ORDER BY c.ordinal_position;`,
    [schema, table],
  )
  return res.rows.map((r) => ({
    name: r.column_name,
    dataType: r.data_type,
    nullable: r.is_nullable === 'YES',
    default: r.column_default,
    isPrimaryKey: r.is_pk,
  }))
}

export async function countRows(
  db: PGlite,
  schema: string,
  table: string,
): Promise<number> {
  try {
    const res = await db.query<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM "${schema}"."${table}";`,
    )
    return res.rows[0]?.n ?? 0
  } catch {
    return 0
  }
}

/** Full introspection of a database: schemas -> tables -> columns + row counts. */
export async function introspect(db: PGlite): Promise<SchemaInfo[]> {
  const tablesRes = await db.query<{ table_schema: string; table_name: string }>(
    `SELECT t.table_schema, t.table_name
       FROM information_schema.tables t
       JOIN pg_namespace n ON n.nspname = t.table_schema
      WHERE t.table_type = 'BASE TABLE' AND ${SCHEMA_FILTER}
      ORDER BY t.table_schema, t.table_name;`,
  )

  const schemas = await listSchemas(db)
  const map = new Map<string, SchemaInfo>()
  for (const name of schemas) map.set(name, { name, tables: [] })

  for (const row of tablesRes.rows) {
    const schema = row.table_schema
    if (!map.has(schema)) map.set(schema, { name: schema, tables: [] })
    const [columns, rowCount] = await Promise.all([
      listColumns(db, schema, row.table_name),
      countRows(db, schema, row.table_name),
    ])
    map.get(schema)!.tables.push({
      schema,
      name: row.table_name,
      columns,
      rowCount,
    })
  }

  return [...map.values()].filter((s) => s.tables.length > 0 || s.name === 'public')
}
