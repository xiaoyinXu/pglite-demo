const CONFIG_KEY = 'pglite-sql-client.embedConfig'

export interface EmbedConfig {
  baseUrl: string
  apiKey: string
  model: string
}

export function getEmbedConfig(): EmbedConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (raw) return JSON.parse(raw) as EmbedConfig
  } catch {
    /* ignore */
  }
  return { baseUrl: '', apiKey: '', model: '' }
}

export function saveEmbedConfig(config: EmbedConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
}

export function isEmbedConfigured(): boolean {
  const c = getEmbedConfig()
  return Boolean(c.baseUrl && c.model)
}

/** Call an OpenAI-compatible /embeddings endpoint and return the vector. */
export async function getEmbedding(text: string): Promise<number[]> {
  const { baseUrl, apiKey, model } = getEmbedConfig()
  if (!baseUrl || !model) {
    throw new Error('Embedding API is not configured. Open Settings to set base URL and model.')
  }
  const url = `${baseUrl.replace(/\/$/, '')}/embeddings`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({ model, input: text }),
  })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Embedding request failed (${res.status}): ${body.slice(0, 200)}`)
  }
  const json = await res.json()
  const embedding = json?.data?.[0]?.embedding
  if (!Array.isArray(embedding)) {
    throw new Error('Embedding response did not contain data[0].embedding.')
  }
  return embedding as number[]
}

export function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}

/**
 * Replace embed('text') / embed("text") macros in SQL with a pgvector literal,
 * calling the embedding API for each unique text. Returns rewritten SQL.
 */
export async function substituteEmbeds(sql: string): Promise<string> {
  const re = /embed\(\s*(['"])((?:\\.|(?!\1).)*)\1\s*\)/gi
  const matches = [...sql.matchAll(re)]
  if (matches.length === 0) return sql

  const cache = new Map<string, number[]>()
  for (const m of matches) {
    const text = m[2].replace(/\\(['"\\])/g, '$1')
    if (!cache.has(text)) {
      cache.set(text, await getEmbedding(text))
    }
  }

  return sql.replace(re, (_full, _q: string, raw: string) => {
    const text = raw.replace(/\\(['"\\])/g, '$1')
    const literal = toVectorLiteral(cache.get(text)!)
    return `'${literal}'::vector`
  })
}
