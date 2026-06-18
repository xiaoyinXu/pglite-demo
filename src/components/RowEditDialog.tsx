import { useState } from 'react'
import type { PGlite } from '@electric-sql/pglite'
import { Modal } from './Modal'
import type { ColumnInfo } from '../db/introspect'
import { formatCell } from '../db/run'

interface Props {
  db: PGlite
  schema: string
  table: string
  columns: ColumnInfo[]
  /** existing row when editing; undefined when inserting */
  row?: Record<string, unknown>
  onClose: () => void
  onSaved: () => void
}

function coerce(value: string, isNull: boolean): unknown {
  if (isNull) return null
  return value
}

export function RowEditDialog({ db, schema, table, columns, row, onClose, onSaved }: Props) {
  const editing = row !== undefined
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {}
    for (const c of columns) v[c.name] = row ? formatCell(row[c.name]) : ''
    return v
  })
  const [nulls, setNulls] = useState<Record<string, boolean>>(() => {
    const n: Record<string, boolean> = {}
    for (const c of columns) n[c.name] = row ? row[c.name] === null || row[c.name] === undefined : false
    return n
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const pkCols = columns.filter((c) => c.isPrimaryKey)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      if (editing) {
        if (pkCols.length === 0) throw new Error('Cannot UPDATE: table has no primary key.')
        const editable = columns.filter((c) => !c.isPrimaryKey)
        const sets = editable.map((c, i) => `"${c.name}" = $${i + 1}`)
        const params = editable.map((c) => coerce(values[c.name], nulls[c.name]))
        const where = pkCols.map((c, i) => `"${c.name}" = $${editable.length + i + 1}`)
        const whereParams = pkCols.map((c) => row![c.name])
        await db.query(
          `UPDATE "${schema}"."${table}" SET ${sets.join(', ')} WHERE ${where.join(' AND ')};`,
          [...params, ...whereParams],
        )
      } else {
        const provided = columns.filter((c) => values[c.name].trim() !== '' || nulls[c.name])
        const names = provided.map((c) => `"${c.name}"`)
        const placeholders = provided.map((_, i) => `$${i + 1}`)
        const params = provided.map((c) => coerce(values[c.name], nulls[c.name]))
        const sql = names.length
          ? `INSERT INTO "${schema}"."${table}" (${names.join(', ')}) VALUES (${placeholders.join(', ')});`
          : `INSERT INTO "${schema}"."${table}" DEFAULT VALUES;`
        await db.query(sql, params)
      }
      onSaved()
    } catch (e) {
      setError(String((e as Error).message ?? e))
      setBusy(false)
    }
  }

  return (
    <Modal
      title={editing ? `Edit row in "${table}"` : `Insert row into "${table}"`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Cancel</button>
          <button className="primary" onClick={submit} disabled={busy}>
            {editing ? 'Save' : 'Insert'}
          </button>
        </>
      }
    >
      {columns.map((c) => {
        const disabled = editing && c.isPrimaryKey
        return (
          <div className="field" key={c.name}>
            <label>
              {c.name} <span className="hint">{c.dataType}{c.isPrimaryKey ? ' · PK' : ''}</span>
            </label>
            <div className="field-row">
              <input
                style={{ flex: 1 }}
                value={values[c.name]}
                disabled={disabled || nulls[c.name]}
                onChange={(e) => setValues({ ...values, [c.name]: e.target.value })}
                placeholder={c.default ? `default: ${c.default}` : c.nullable ? 'NULL' : ''}
              />
              {c.nullable && !disabled && (
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={nulls[c.name]}
                    onChange={(e) => setNulls({ ...nulls, [c.name]: e.target.checked })}
                  />
                  null
                </label>
              )}
            </div>
          </div>
        )
      })}
      {columns.some((c) => c.dataType === 'vector') && (
        <span className="hint">For vector columns, paste a literal like [0.1,0.2,…] (without quotes).</span>
      )}
      {error && <div className="error-text">{error}</div>}
    </Modal>
  )
}
