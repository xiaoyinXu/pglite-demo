import { useState } from 'react'
import { Modal } from './Modal'
import { getEmbedConfig, saveEmbedConfig, type EmbedConfig } from '../db/embed'

interface Props {
  onClose: () => void
  onSaved: () => void
}

export function SettingsDialog({ onClose, onSaved }: Props) {
  const [cfg, setCfg] = useState<EmbedConfig>(getEmbedConfig())

  const save = () => {
    saveEmbedConfig({
      baseUrl: cfg.baseUrl.trim(),
      apiKey: cfg.apiKey.trim(),
      model: cfg.model.trim(),
    })
    onSaved()
  }

  return (
    <Modal
      title="Embedding Settings"
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Cancel</button>
          <button className="primary" onClick={save}>
            Save
          </button>
        </>
      }
    >
      <span className="hint">
        OpenAI-compatible embeddings endpoint. The browser POSTs to{' '}
        <span className="mono">{'{base_url}'}/embeddings</span> with{' '}
        <span className="mono">{'{ model, input }'}</span>. The endpoint must allow your browser
        origin (CORS) or sit behind a local proxy.
      </span>
      <div className="field">
        <label>Base URL</label>
        <input
          value={cfg.baseUrl}
          onChange={(e) => setCfg({ ...cfg, baseUrl: e.target.value })}
          placeholder="https://api.openai.com/v1"
        />
      </div>
      <div className="field">
        <label>API Key</label>
        <input
          type="password"
          value={cfg.apiKey}
          onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value })}
          placeholder="sk-…"
        />
      </div>
      <div className="field">
        <label>Model</label>
        <input
          value={cfg.model}
          onChange={(e) => setCfg({ ...cfg, model: e.target.value })}
          placeholder="text-embedding-3-small"
        />
      </div>
    </Modal>
  )
}
