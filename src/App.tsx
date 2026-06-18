import { useCallback, useEffect, useState } from 'react'
import type { PGlite } from '@electric-sql/pglite'
import { Sidebar, type OpenTableRequest } from './components/Sidebar'
import { SqlEditor } from './components/SqlEditor'
import { TableView } from './components/TableView'
import { EmbedPanel } from './components/EmbedPanel'
import { CreateDatabaseDialog } from './components/CreateDatabaseDialog'
import { CreateTableDialog } from './components/CreateTableDialog'
import { SettingsDialog } from './components/SettingsDialog'
import { openDb } from './db/manager'

type Tab =
  | { id: string; kind: 'query'; dbName: string; title: string }
  | { id: string; kind: 'table'; dbName: string; schema: string; table: string; title: string }
  | { id: string; kind: 'embed'; title: string }

let tabSeq = 1

export default function App() {
  const [tabs, setTabs] = useState<Tab[]>([])
  const [activeTab, setActiveTab] = useState<string>('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [dbCache, setDbCache] = useState<Record<string, PGlite>>({})

  const [showNewDb, setShowNewDb] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [newTableFor, setNewTableFor] = useState<{ dbName: string; schema: string } | null>(null)

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), [])

  const ensureDb = useCallback(
    async (name: string): Promise<PGlite> => {
      if (dbCache[name]) return dbCache[name]
      const db = await openDb(name)
      setDbCache((c) => ({ ...c, [name]: db }))
      return db
    },
    [dbCache],
  )

  const openQueryTab = useCallback(
    async (dbName: string) => {
      await ensureDb(dbName)
      const id = `q${tabSeq++}`
      setTabs((t) => [...t, { id, kind: 'query', dbName, title: `Query · ${dbName}` }])
      setActiveTab(id)
    },
    [ensureDb],
  )

  const openTableTab = useCallback(
    async (req: OpenTableRequest) => {
      await ensureDb(req.dbName)
      const existing = tabs.find(
        (t) =>
          t.kind === 'table' &&
          t.dbName === req.dbName &&
          t.schema === req.schema &&
          t.table === req.table,
      )
      if (existing) {
        setActiveTab(existing.id)
        return
      }
      const id = `t${tabSeq++}`
      setTabs((t) => [
        ...t,
        {
          id,
          kind: 'table',
          dbName: req.dbName,
          schema: req.schema,
          table: req.table,
          title: `${req.table}`,
        },
      ])
      setActiveTab(id)
    },
    [ensureDb, tabs],
  )

  const openEmbedTab = useCallback(() => {
    const existing = tabs.find((t) => t.kind === 'embed')
    if (existing) {
      setActiveTab(existing.id)
      return
    }
    const id = `e${tabSeq++}`
    setTabs((t) => [...t, { id, kind: 'embed', title: 'Embed' }])
    setActiveTab(id)
  }, [tabs])

  const closeTab = (id: string) => {
    setTabs((t) => {
      const next = t.filter((x) => x.id !== id)
      if (activeTab === id) setActiveTab(next[next.length - 1]?.id ?? '')
      return next
    })
  }

  // Preload DBs referenced by open tabs (e.g. after creating one).
  useEffect(() => {
    for (const t of tabs) {
      if ('dbName' in t && !dbCache[t.dbName]) void ensureDb(t.dbName)
    }
  }, [tabs, dbCache, ensureDb])

  const current = tabs.find((t) => t.id === activeTab)

  return (
    <div className="app">
      <div className="toolbar">
        <span className="title">PGlite SQL Client</span>
        <button onClick={() => setShowNewDb(true)}>＋ Database</button>
        <button onClick={openEmbedTab}>Embed</button>
        <span className="spacer" />
        <button onClick={() => setShowSettings(true)}>⚙ Settings</button>
      </div>

      <div className="body">
        <Sidebar
          refreshKey={refreshKey}
          onNewDatabase={() => setShowNewDb(true)}
          onNewTable={(dbName, schema) => setNewTableFor({ dbName, schema })}
          onOpenTable={(req) => void openTableTab(req)}
          onNewQuery={(dbName) => void openQueryTab(dbName)}
          onDatabasesChanged={refresh}
        />

        <div className="main">
          <div className="tabs">
            {tabs.map((t) => (
              <div
                key={t.id}
                className={`tab ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                <span>{t.title}</span>
                <button
                  className="close"
                  onClick={(e) => {
                    e.stopPropagation()
                    closeTab(t.id)
                  }}
                >
                  ✕
                </button>
              </div>
            ))}
            {current && current.kind !== 'embed' && 'dbName' in current && (
              <div className="tab" onClick={() => void openQueryTab(current.dbName)}>
                <span>＋ Query</span>
              </div>
            )}
          </div>

          <div className="tab-content">
            {!current && (
              <div className="empty-state">
                <div>Select a database, then open a table or a query tab.</div>
                <button className="primary" onClick={() => setShowNewDb(true)}>
                  ＋ New Database
                </button>
              </div>
            )}
            {tabs.map((t) => {
              const db = 'dbName' in t ? dbCache[t.dbName] : undefined
              const visible = t.id === activeTab
              return (
                <div
                  key={t.id}
                  style={{ display: visible ? 'flex' : 'none', flex: 1, minHeight: 0, flexDirection: 'column' }}
                >
                  {t.kind === 'query' &&
                    (db ? (
                      <SqlEditor db={db} onChanged={refresh} />
                    ) : (
                      <div className="empty-state">Opening database…</div>
                    ))}
                  {t.kind === 'table' &&
                    (db ? (
                      <TableView db={db} schema={t.schema} table={t.table} />
                    ) : (
                      <div className="empty-state">Opening database…</div>
                    ))}
                  {t.kind === 'embed' && <EmbedPanel />}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {showNewDb && (
        <CreateDatabaseDialog
          onClose={() => setShowNewDb(false)}
          onCreated={(name) => {
            setShowNewDb(false)
            refresh()
            void openQueryTab(name)
          }}
        />
      )}
      {newTableFor && (
        <CreateTableDialogWrapper
          dbName={newTableFor.dbName}
          schema={newTableFor.schema}
          ensureDb={ensureDb}
          onClose={() => setNewTableFor(null)}
          onCreated={() => {
            setNewTableFor(null)
            refresh()
          }}
        />
      )}
      {showSettings && (
        <SettingsDialog onClose={() => setShowSettings(false)} onSaved={() => setShowSettings(false)} />
      )}
    </div>
  )
}

function CreateTableDialogWrapper({
  dbName,
  schema,
  ensureDb,
  onClose,
  onCreated,
}: {
  dbName: string
  schema: string
  ensureDb: (name: string) => Promise<PGlite>
  onClose: () => void
  onCreated: () => void
}) {
  const [db, setDb] = useState<PGlite | null>(null)
  useEffect(() => {
    void ensureDb(dbName).then(setDb)
  }, [dbName, ensureDb])
  if (!db) return null
  return (
    <CreateTableDialog db={db} schema={schema} onClose={onClose} onCreated={onCreated} />
  )
}
