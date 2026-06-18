import type { PGlite } from '@electric-sql/pglite'
import { substituteEmbeds } from './embed'

export interface QueryResult {
  fields: { name: string; dataTypeID: number }[]
  rows: Record<string, unknown>[]
  affectedRows?: number
  command?: string
  durationMs: number
}

/**
 * Run SQL after substituting embed() macros. Uses exec() so multiple
 * statements are supported; returns the last statement's result.
 */
export async function runSql(db: PGlite, rawSql: string): Promise<QueryResult> {
  const sql = await substituteEmbeds(rawSql)
  const start = performance.now()
  const results = await db.exec(sql)
  const durationMs = performance.now() - start
  const last = results[results.length - 1]
  return {
    fields: last?.fields ?? [],
    rows: (last?.rows as Record<string, unknown>[]) ?? [],
    affectedRows: last?.affectedRows,
    durationMs,
  }
}

export function formatCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
