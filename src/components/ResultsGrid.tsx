import { formatCell, type QueryResult } from '../db/run'

interface ResultsGridProps {
  result: QueryResult | null
  onRowClick?: (row: Record<string, unknown>, index: number) => void
  selectedRow?: number
}

export function ResultsGrid({ result, onRowClick, selectedRow }: ResultsGridProps) {
  if (!result) {
    return <div className="empty-state">No results yet.</div>
  }
  if (result.fields.length === 0) {
    return (
      <div className="empty-state">
        {result.affectedRows != null
          ? `Query OK. ${result.affectedRows} row(s) affected.`
          : 'Query executed.'}
      </div>
    )
  }

  return (
    <div className="grid-wrap">
      <table className="grid">
        <thead>
          <tr>
            <th className="rownum"></th>
            {result.fields.map((f) => (
              <th key={f.name}>{f.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row, i) => (
            <tr
              key={i}
              onClick={() => onRowClick?.(row, i)}
              style={selectedRow === i ? { outline: '1px solid var(--accent)' } : undefined}
            >
              <td className="rownum">{i + 1}</td>
              {result.fields.map((f) => {
                const v = row[f.name]
                const isNull = v === null || v === undefined
                const text = formatCell(v)
                return (
                  <td key={f.name} className={isNull ? 'null' : undefined} title={text}>
                    {isNull ? '[null]' : text}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
