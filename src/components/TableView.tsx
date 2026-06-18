import { useCallback, useEffect, useState } from 'react'
import type { PGlite } from '@electric-sql/pglite'
import type { ColumnInfo } from '../db/introspect'
import { listColumns } from '../db/introspect'
import { formatCell } from '../db/run'
import { RowEditDialog } from './RowEditDialog'

interface Props {
  db: PGlite
  schema: string
  table: string
}

const PAGE_SIZE = 100

export function TableView({ db, schema, table }: Props) {
  const [columns, setColumns] = useState<ColumnInfo[]>([])
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'insert' | 'edit' | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const cols = await listColumns(db, schema, table)
      setColumns(cols)
      const countRes = await db.query<{ n: number }>(
        `SELECT COUNT(*)::int AS n FROM "${schema}"."${table}";`,
      )
      setTotal(countRes.rows[0]?.n ?? 0)
      const res = await db.query<Record<string, unknown>>(
        `SELECT * FROM "${schema}"."${table}" LIMIT ${PAGE_SIZE} OFFSET ${page * PAGE_SIZE};`,
      )
      setRows(res.rows)
      setSelected(null)
    } catch (e) {
      setError(String((e as Error).message ?? e))
    }
  }, [db, schema, table, page])

  useEffect(() => {
    void load()
  }, [load])

  const pkCols = columns.filter((c) => c.isPrimaryKey)

  const deleteSelected = async () => {
    if (selected == null) return
    if (pkCols.length === 0) {
      setError('Cannot delete: table has no primary key.')
      return
    }
    const row = rows[selected]
    if (!confirm('Delete the selected row?')) return
    try {
      const where = pkCols.map((c, i) => `"${c.name}" = $${i + 1}`)
      await db.query(
        `DELETE FROM "${schema}"."${table}" WHERE ${where.join(' AND ')};`,
        pkCols.map((c) => row[c.name]),
      )
      await load()
    } catch (e) {
      setError(String((e as Error).message ?? e))
    }
  }

  const maxPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1)

  return (
    <div className="dataview">
      <div className="dataview-toolbar">
        <button onClick={() => setDialog('insert')}>+ Row</button>
        <button onClick={() => selected != null && setDialog('edit')} disabled={selected == null}>
          Edit
        </button>
        <button className="danger" onClick={deleteSelected} disabled={selected == null}>
          Delete
        </button>
        <button className="icon" onClick={() => void load()} title="Refresh">
          ⟳
        </button>
        <span className="spacer" />
        <button className="icon" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
          ‹
        </button>
        <span className="pageinfo">
          {total === 0 ? '0' : `${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, total)}`} of {total}
        </span>
        <button
          className="icon"
          onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
          disabled={page >= maxPage}
        >
          ›
        </button>
      </div>

      <div className="grid-wrap">
        <table className="grid">
          <thead>
            <tr>
              <th className="rownum"></th>
              {columns.map((c) => (
                <th key={c.name} title={c.dataType}>
                  {c.isPrimaryKey ? '🔑 ' : ''}
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                onClick={() => setSelected(i)}
                onDoubleClick={() => {
                  setSelected(i)
                  setDialog('edit')
                }}
                style={selected === i ? { outline: '1px solid var(--accent)' } : undefined}
              >
                <td className="rownum">{page * PAGE_SIZE + i + 1}</td>
                {columns.map((c) => {
                  const v = row[c.name]
                  const isNull = v === null || v === undefined
                  const text = formatCell(v)
                  return (
                    <td key={c.name} className={isNull ? 'null' : undefined} title={text}>
                      {isNull ? '[null]' : text}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && <div className="status-bar error">{error}</div>}

      {dialog === 'insert' && (
        <RowEditDialog
          db={db}
          schema={schema}
          table={table}
          columns={columns}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            void load()
          }}
        />
      )}
      {dialog === 'edit' && selected != null && (
        <RowEditDialog
          db={db}
          schema={schema}
          table={table}
          columns={columns}
          row={rows[selected]}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            void load()
          }}
        />
      )}
    </div>
  )
}
