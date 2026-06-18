import { useCallback, useEffect, useState } from 'react'
import type { PGlite } from '@electric-sql/pglite'
import { dropDatabase, listDatabases, openDb } from '../db/manager'
import { introspect, type SchemaInfo, type TableInfo } from '../db/introspect'

export interface OpenTableRequest {
  dbName: string
  schema: string
  table: string
}

interface Props {
  refreshKey: number
  onNewDatabase: () => void
  onNewTable: (dbName: string, schema: string) => void
  onOpenTable: (req: OpenTableRequest) => void
  onNewQuery: (dbName: string) => void
  onDatabasesChanged: () => void
}

interface DbState {
  schemas: SchemaInfo[]
  loaded: boolean
}

export function Sidebar({
  refreshKey,
  onNewDatabase,
  onNewTable,
  onOpenTable,
  onNewQuery,
  onDatabasesChanged,
}: Props) {
  const [databases, setDatabases] = useState<string[]>([])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [dbStates, setDbStates] = useState<Record<string, DbState>>({})
  const [selected, setSelected] = useState<string>('')

  useEffect(() => {
    setDatabases(listDatabases())
  }, [refreshKey])

  const loadDb = useCallback(async (name: string) => {
    const db: PGlite = await openDb(name)
    const schemas = await introspect(db)
    setDbStates((s) => ({ ...s, [name]: { schemas, loaded: true } }))
  }, [])

  // Reload any already-expanded databases when refreshKey changes.
  useEffect(() => {
    for (const name of expanded) void loadDb(name)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey])

  const toggleDb = async (name: string) => {
    const next = new Set(expanded)
    if (next.has(name)) {
      next.delete(name)
    } else {
      next.add(name)
      if (!dbStates[name]?.loaded) await loadDb(name)
    }
    setExpanded(next)
  }

  const toggle = (key: string) => {
    const next = new Set(expanded)
    next.has(key) ? next.delete(key) : next.add(key)
    setExpanded(next)
  }

  const handleDrop = async (name: string) => {
    if (!confirm(`Drop database "${name}"? This permanently deletes all its data.`)) return
    await dropDatabase(name)
    onDatabasesChanged()
  }

  const twisty = (open: boolean) => <span className="twisty">{open ? '▼' : '▶'}</span>

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <span>Databases</span>
        <span className="spacer" />
        <button className="icon" title="New database" onClick={onNewDatabase}>
          ＋
        </button>
        <button className="icon" title="Refresh" onClick={onDatabasesChanged}>
          ⟳
        </button>
      </div>
      <div className="tree">
        {databases.length === 0 && (
          <div className="empty-state" style={{ padding: 20, fontSize: 12 }}>
            No databases.
            <button className="primary" onClick={onNewDatabase}>
              Create one
            </button>
          </div>
        )}
        {databases.map((name) => {
          const open = expanded.has(name)
          const state = dbStates[name]
          return (
            <div className="tree-node" key={name}>
              <div
                className={`tree-row ${selected === name ? 'selected' : ''}`}
                onClick={() => {
                  setSelected(name)
                  void toggleDb(name)
                }}
              >
                {twisty(open)}
                <span className="node-icon">🗄️</span>
                <span className="label">{name}</span>
                <span className="node-actions">
                  <button
                    className="icon"
                    title="New SQL query"
                    onClick={(e) => {
                      e.stopPropagation()
                      onNewQuery(name)
                    }}
                  >
                    ▶
                  </button>
                  <button
                    className="icon"
                    title="Drop database"
                    onClick={(e) => {
                      e.stopPropagation()
                      void handleDrop(name)
                    }}
                  >
                    🗑
                  </button>
                </span>
              </div>
              {open && (
                <div className="tree-children">
                  {!state?.loaded && <div className="tree-row">Loading…</div>}
                  {state?.schemas.map((schema) => {
                    const skey = `${name}/${schema.name}`
                    const sopen = expanded.has(skey)
                    return (
                      <div className="tree-node" key={skey}>
                        <div className="tree-row" onClick={() => toggle(skey)}>
                          {twisty(sopen)}
                          <span className="node-icon">📂</span>
                          <span className="label">{schema.name}</span>
                          <span className="node-actions">
                            <button
                              className="icon"
                              title="New table"
                              onClick={(e) => {
                                e.stopPropagation()
                                onNewTable(name, schema.name)
                              }}
                            >
                              ＋
                            </button>
                          </span>
                        </div>
                        {sopen && (
                          <div className="tree-children">
                            {schema.tables.length === 0 && (
                              <div className="tree-row" style={{ color: 'var(--text-dim)' }}>
                                (no tables)
                              </div>
                            )}
                            {schema.tables.map((t: TableInfo) => {
                              const tkey = `${skey}/${t.name}`
                              const topen = expanded.has(tkey)
                              return (
                                <div className="tree-node" key={tkey}>
                                  <div
                                    className="tree-row"
                                    onClick={() => toggle(tkey)}
                                    onDoubleClick={() =>
                                      onOpenTable({ dbName: name, schema: schema.name, table: t.name })
                                    }
                                  >
                                    {twisty(topen)}
                                    <span className="node-icon">▦</span>
                                    <span className="label">{t.name}</span>
                                    <span className="count">{t.rowCount}</span>
                                    <span className="node-actions">
                                      <button
                                        className="icon"
                                        title="Open data"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          onOpenTable({
                                            dbName: name,
                                            schema: schema.name,
                                            table: t.name,
                                          })
                                        }}
                                      >
                                        ⊞
                                      </button>
                                    </span>
                                  </div>
                                  {topen && (
                                    <div className="tree-children">
                                      {t.columns.map((c) => (
                                        <div className="tree-row" key={c.name}>
                                          <span className="twisty" />
                                          <span className="node-icon">
                                            {c.isPrimaryKey ? '🔑' : '·'}
                                          </span>
                                          <span className="label">{c.name}</span>
                                          <span className="count">{c.dataType}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
