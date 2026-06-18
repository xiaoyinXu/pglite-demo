import { useCallback, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { sql, PostgreSQL } from '@codemirror/lang-sql'
import { EditorView } from '@codemirror/view'
import type { PGlite } from '@electric-sql/pglite'
import { runSql, type QueryResult } from '../db/run'
import { ResultsGrid } from './ResultsGrid'

interface SqlEditorProps {
  db: PGlite
  initialSql?: string
  onChanged?: () => void
}

const cmTheme = EditorView.theme(
  {
    '&': { backgroundColor: '#2b2b2b', color: '#bbbbbb', height: '100%' },
    '.cm-content': { fontFamily: 'var(--font-mono)', caretColor: '#e8e8e8' },
    '.cm-gutters': { backgroundColor: '#313335', color: '#606366', border: 'none' },
    '.cm-activeLine': { backgroundColor: '#323232' },
    '.cm-activeLineGutter': { backgroundColor: '#323232' },
    '.cm-selectionBackground, ::selection': { backgroundColor: '#2d5177 !important' },
  },
  { dark: true },
)

export function SqlEditor({ db, initialSql, onChanged }: SqlEditorProps) {
  const [code, setCode] = useState(initialSql ?? 'SELECT 1;')
  const [result, setResult] = useState<QueryResult | null>(null)
  const [status, setStatus] = useState<{ text: string; kind: 'ok' | 'error' | '' }>({
    text: 'Ready.',
    kind: '',
  })
  const [running, setRunning] = useState(false)

  const run = useCallback(async () => {
    setRunning(true)
    setStatus({ text: 'Running…', kind: '' })
    try {
      const res = await runSql(db, code)
      setResult(res)
      const summary =
        res.fields.length > 0
          ? `${res.rows.length} row(s) in ${res.durationMs.toFixed(0)} ms`
          : `OK${res.affectedRows != null ? `, ${res.affectedRows} affected` : ''} in ${res.durationMs.toFixed(0)} ms`
      setStatus({ text: summary, kind: 'ok' })
      onChanged?.()
    } catch (e) {
      setStatus({ text: String((e as Error).message ?? e), kind: 'error' })
    } finally {
      setRunning(false)
    }
  }, [db, code, onChanged])

  return (
    <div className="split">
      <div className="split-top">
        <div className="editor-toolbar">
          <button className="primary" onClick={run} disabled={running}>
            ▶ Run
          </button>
          <span className="hint">⌘/Ctrl+Enter to run · use embed('text') for vectors</span>
        </div>
        <div className="cm-wrap">
          <CodeMirror
            value={code}
            height="100%"
            theme="dark"
            extensions={[sql({ dialect: PostgreSQL }), cmTheme]}
            onChange={setCode}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault()
                void run()
              }
            }}
          />
        </div>
      </div>
      <div className="split-bottom">
        <ResultsGrid result={result} />
        <div className={`status-bar ${status.kind}`}>{status.text}</div>
      </div>
    </div>
  )
}
