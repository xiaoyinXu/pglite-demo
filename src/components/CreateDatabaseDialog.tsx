import { useState } from 'react'
import { Modal } from './Modal'
import { createDatabase } from '../db/manager'

interface Props {
  onClose: () => void
  onCreated: (name: string) => void
}

export function CreateDatabaseDialog({ onClose, onCreated }: Props) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await createDatabase(name.trim())
      onCreated(name.trim())
    } catch (e) {
      setError(String((e as Error).message ?? e))
      setBusy(false)
    }
  }

  return (
    <Modal
      title="New Database"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Cancel</button>
          <button className="primary" onClick={submit} disabled={busy || !name.trim()}>
            Create
          </button>
        </>
      }
    >
      <div className="field">
        <label>Database name</label>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && name.trim() && submit()}
          placeholder="my_database"
        />
      </div>
      <span className="hint">A separate persisted PGlite instance (idb://name) with pgvector enabled.</span>
      {error && <div className="error-text">{error}</div>}
    </Modal>
  )
}
