import { useState } from 'react'
import type { PGlite } from '@electric-sql/pglite'
import { Modal } from './Modal'

interface Props {
  db: PGlite
  schema: string
  onClose: () => void
  onCreated: () => void
}

interface ColDraft {
  name: string
  type: string
  vectorDim: string
  pk: boolean
  notNull: boolean
  def: string
}

const TYPES = [
  'serial',
  'integer',
  'bigint',
  'text',
  'varchar(255)',
  'boolean',
  'double precision',
  'numeric',
  'date',
  'timestamptz',
  'jsonb',
  'uuid',
  'vector',
]

function blankCol(): ColDraft {
  return { name: '', type: 'text', vectorDim: '1536', pk: false, notNull: false, def: '' }
}

function buildSql(schema: string, table: string, cols: ColDraft[]): string {
  const defs = cols
    .filter((c) => c.name.trim())
    .map((c) => {
      const type = c.type === 'vector' ? `vector(${c.vectorDim || '1536'})` : c.type
      let line = `  "${c.name.trim()}" ${type}`
      if (c.pk) line += ' PRIMARY KEY'
      if (c.notNull && !c.pk) line += ' NOT NULL'
      if (c.def.trim()) line += ` DEFAULT ${c.def.trim()}`
      return line
    })
  return `CREATE TABLE "${schema}"."${table}" (\n${defs.join(',\n')}\n);`
}

export function CreateTableDialog({ db, schema, onClose, onCreated }: Props) {
  const [table, setTable] = useState('')
  const [cols, setCols] = useState<ColDraft[]>([
    { name: 'id', type: 'serial', vectorDim: '1536', pk: true, notNull: false, def: '' },
    blankCol(),
  ])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const update = (i: number, patch: Partial<ColDraft>) =>
    setCols((cs) => cs.map((c, idx) => (idx === i ? { ...c, ...patch } : c)))
  const remove = (i: number) => setCols((cs) => cs.filter((_, idx) => idx !== i))

  const preview = table.trim() ? buildSql(schema, table.trim(), cols) : ''

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await db.exec(buildSql(schema, table.trim(), cols))
      onCreated()
    } catch (e) {
      setError(String((e as Error).message ?? e))
      setBusy(false)
    }
  }

  return (
    <Modal
      title={`New Table in "${schema}"`}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Cancel</button>
          <button
            className="primary"
            onClick={submit}
            disabled={busy || !table.trim() || !cols.some((c) => c.name.trim())}
          >
            Create
          </button>
        </>
      }
    >
      <div className="field">
        <label>Table name</label>
        <input autoFocus value={table} onChange={(e) => setTable(e.target.value)} placeholder="items" />
      </div>

      <div className="field">
        <label>Columns</label>
        <div className="col-editor">
          {cols.map((c, i) => (
            <div className="col-row" key={i}>
              <input
                placeholder="name"
                value={c.name}
                onChange={(e) => update(i, { name: e.target.value })}
              />
              <div className="field-row">
                <select value={c.type} onChange={(e) => update(i, { type: e.target.value })}>
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                {c.type === 'vector' && (
                  <input
                    style={{ width: 64 }}
                    value={c.vectorDim}
                    onChange={(e) => update(i, { vectorDim: e.target.value })}
                    placeholder="dim"
                  />
                )}
              </div>
              <label className="checkbox">
                <input type="checkbox" checked={c.pk} onChange={(e) => update(i, { pk: e.target.checked })} />
                PK
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={c.notNull}
                  onChange={(e) => update(i, { notNull: e.target.checked })}
                />
                NN
              </label>
              <button className="icon" onClick={() => remove(i)} title="Remove column">
                ✕
              </button>
            </div>
          ))}
          <button onClick={() => setCols((cs) => [...cs, blankCol()])}>+ Add column</button>
        </div>
      </div>

      {preview && (
        <div className="field">
          <label>SQL preview</label>
          <pre className="vector-output">{preview}</pre>
        </div>
      )}
      {error && <div className="error-text">{error}</div>}
    </Modal>
  )
}
