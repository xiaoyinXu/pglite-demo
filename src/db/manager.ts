import { PGlite } from '@electric-sql/pglite'
import { vector } from '@electric-sql/pglite/vector'

const REGISTRY_KEY = 'pglite-sql-client.databases'

const instances = new Map<string, PGlite>()
const ready = new Map<string, Promise<PGlite>>()

export function listDatabases(): string[] {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

function saveRegistry(names: string[]) {
  localStorage.setItem(REGISTRY_KEY, JSON.stringify([...new Set(names)].sort()))
}

export function registerDatabase(name: string) {
  saveRegistry([...listDatabases(), name])
}

/** Open (or create) a persisted PGlite instance with pgvector enabled. */
export function openDb(name: string): Promise<PGlite> {
  const existing = ready.get(name)
  if (existing) return existing

  const promise = (async () => {
    const db = new PGlite(`idb://${name}`, { extensions: { vector } })
    await db.waitReady
    await db.exec('CREATE EXTENSION IF NOT EXISTS vector;')
    instances.set(name, db)
    return db
  })()

  ready.set(name, promise)
  return promise
}

export async function createDatabase(name: string): Promise<PGlite> {
  if (!/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(name)) {
    throw new Error('Invalid database name. Use letters, numbers, _ and - only.')
  }
  if (listDatabases().includes(name)) {
    throw new Error(`Database "${name}" already exists.`)
  }
  const db = await openDb(name)
  registerDatabase(name)
  return db
}

export async function dropDatabase(name: string): Promise<void> {
  const db = instances.get(name)
  if (db) {
    await db.close()
    instances.delete(name)
  }
  ready.delete(name)
  saveRegistry(listDatabases().filter((n) => n !== name))
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(`/pglite/${name}`)
    req.onsuccess = req.onerror = req.onblocked = () => resolve()
  })
}
