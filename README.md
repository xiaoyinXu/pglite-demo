# PGlite SQL Client

A browser-based, DataGrip-style SQL client built on [PGlite](https://github.com/electric-sql/pglite)
(Postgres in WebAssembly). Manage databases, schemas, and tables; run SQL; do
form-based CRUD; and use **pgvector** for vector similarity search — all locally
in the browser, with data persisted to IndexedDB.

## Features

- **Object tree** (left panel): databases → schemas → tables → columns, with row counts and PK markers.
- **Multiple databases**: each is a separate persisted PGlite instance (`idb://<name>`).
- **SQL editor**: CodeMirror with Postgres highlighting. Run with the button or ⌘/Ctrl+Enter.
- **Form-based CRUD**: create tables (with a `vector(n)` type option), insert/edit/delete rows.
- **pgvector**: `vector` columns and distance operators (`<->`, `<#>`, `<=>`) work out of the box.
- **Embeddings**:
  - `embed('text')` **macro** in SQL — the app calls your embedding API in JS and
    substitutes a real `'[...]'::vector` literal before running the query.
  - An **Embed panel** to generate a vector from text and copy it.

## Why embeddings are generated in JS

SQL running inside WASM Postgres cannot make HTTP calls. So the app calls an
OpenAI-compatible `/embeddings` endpoint from the browser, then injects the
resulting vector into your SQL. Configure the endpoint under **⚙ Settings**
(base URL, API key, model). The endpoint must allow your browser origin (CORS)
or sit behind a local proxy — point `base_url` at whatever works for you.

## Getting started

```bash
npm install
npm run dev
```

Open the printed URL. Create a database, then open a query tab (the ▶ icon on a
database row) or double-click a table to view/edit its data.

### Example: vector search with the embed() macro

```sql
CREATE TABLE docs (id serial PRIMARY KEY, body text, embedding vector(1536));
-- insert rows with embeddings (via form, or precomputed literals)…
SELECT id, body
FROM docs
ORDER BY embedding <-> embed('what I am searching for')
LIMIT 5;
```

## Build

```bash
npm run build      # type-check + production bundle into dist/
npm run preview    # serve the production build
```
