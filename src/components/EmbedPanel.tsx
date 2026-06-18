import { useState } from 'react'
import { getEmbedding, isEmbedConfigured, toVectorLiteral } from '../db/embed'

export function EmbedPanel() {
  const [text, setText] = useState('')
  const [vec, setVec] = useState<number[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const configured = isEmbedConfigured()

  const generate = async () => {
    setBusy(true)
    setError(null)
    setVec(null)
    try {
      setVec(await getEmbedding(text))
    } catch (e) {
      setError(String((e as Error).message ?? e))
    } finally {
      setBusy(false)
    }
  }

  const literal = vec ? `'${toVectorLiteral(vec)}'::vector` : ''

  const copy = async () => {
    await navigator.clipboard.writeText(literal)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  return (
    <div className="tab-content" style={{ padding: 16, gap: 12, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
      <div className="field-row">
        <strong style={{ color: 'var(--text-bright)' }}>Generate Embedding</strong>
        <span className={`badge ${configured ? 'ok' : 'warn'}`}>
          {configured ? 'API configured' : 'Not configured'}
        </span>
      </div>
      <div className="field">
        <label>Text</label>
        <textarea
          className="code"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter text to embed…"
        />
      </div>
      <div className="field-row">
        <button className="primary" onClick={generate} disabled={busy || !text.trim() || !configured}>
          {busy ? 'Generating…' : 'Generate vector'}
        </button>
        {vec && (
          <>
            <span className="hint">dim {vec.length}</span>
            <button onClick={copy}>{copied ? 'Copied!' : 'Copy ::vector literal'}</button>
          </>
        )}
      </div>
      {error && <div className="error-text">{error}</div>}
      {vec && <div className="vector-output">{literal}</div>}
    </div>
  )
}
