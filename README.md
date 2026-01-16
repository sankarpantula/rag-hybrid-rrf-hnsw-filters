
# RAG Node + Postgres (pgvector) – Hybrid (Vector + Keyword) with RRF, HNSW, and Metadata Filters

## Features
- **No Prisma** – pure `pg` client
- **Embeddings**: OpenAI `text-embedding-3-small` (1536 dims) or Ollama `nomic-embed-text` (≈768 dims, v1.5 variable)
- **LLM**: OpenAI Chat or local Ollama Chat
- **Ingestion**: .pdf, .txt, .md, .json, .doc, .docx, .csv, .xlsx
- **Hybrid Retrieval**: pgvector cosine + FTS GIN → **RRF** (default 70/30, k=60)
- **Indexes**: **HNSW** on `chunks.embedding` for fast ANN; FTS GIN; metadata indexes
- **Metadata Filters**: by document id, filename like, mimetypes, labels (any), category, source, published date range
- **UI**: Express + EJS + Tailwind

> Cosine operator `<=>` is used from pgvector; HNSW index uses `vector_cosine_ops` and is ideal for fast ANN with higher recall; remember trade‑offs (build time/memory). citeturn1search26turn2search54turn2search57

## Quick Start
```bash
npm i
cp .env.example .env
# set DATABASE_URL, providers, models, EMBEDDING_DIM (1536 OpenAI, 768 Nomic)
npm run prepare-db
npm run dev   # or: npm run build && npm start
```
Open http://localhost:3000

### Ollama (optional)
```bash
ollama pull nomic-embed-text
ollama pull llama3.1:8b
```
**API endpoints** used: `/api/embeddings` for embeddings and `/api/chat` for LLM chat. citeturn1search15turn1search21

## HNSW Tuning
We create an HNSW index for cosine:
```sql
CREATE INDEX IF NOT EXISTS idx_chunks_embedding_hnsw
  ON chunks USING hnsw (embedding vector_cosine_ops);
```
Tune build params if desired:
```sql
CREATE INDEX IF NOT EXISTS idx_chunks_embedding_hnsw
  ON chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m=16, ef_construction=64);
```
At query time, we set `SET LOCAL hnsw.ef_search = <env>` (default 100). Larger values increase recall with some latency cost. citeturn2search57

## Metadata Filters (examples)
Send filters in `/chat/ask` body:
```json
{
  "question": "Summarize the HR policy changes",
  "filters": {
    "labelsAny": ["hr","policy"],
    "mimetypes": ["application/pdf"],
    "category": "knowledge-base",
    "publishedFrom": "2024-01-01T00:00:00Z",
    "publishedTo": "2025-12-31T23:59:59Z"
  }
}
```
Filters are applied to both candidate sets **before** RRF fusion.

## Why this design
- **Vector ops**: cosine distance `<=>` with similarity `1 - distance` is convenient for scoring and works well for modern text embeddings. citeturn1search26turn1search28
- **FTS**: `tsvector` + **GIN** is the preferred indexing approach for Postgres full‑text search. citeturn1search38
- **RRF**: robust rank fusion for hybrid search; default **k=60** and configurable weights. citeturn1search32turn1search33

MIT
# rag-hybrid-rrf-hnsw-filters
