
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS vector; -- pgvector
CREATE EXTENSION IF NOT EXISTS pg_trgm; -- optional helper

-- Documents metadata
CREATE TABLE IF NOT EXISTS documents (
  id SERIAL PRIMARY KEY,
  filename TEXT NOT NULL,
  mimetype TEXT,
  size_bytes INTEGER,
  status TEXT NOT NULL DEFAULT 'uploaded',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  title TEXT,
  author TEXT,
  source TEXT,
  doc_category TEXT,
  labels TEXT[],
  published_at TIMESTAMPTZ,
  metadata JSONB
);

-- Chunks: text + FTS + embedding
-- NOTE: Replace <EMBEDDING_DIM> with your embedding dimension
CREATE TABLE IF NOT EXISTS chunks (
  id BIGSERIAL PRIMARY KEY,
  document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  content_tsv TSVECTOR,
  embedding VECTOR(<EMBEDDING_DIM>)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_chunks_doc ON chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_tsv ON chunks USING GIN (content_tsv);

-- Metadata indexes for filters
CREATE INDEX IF NOT EXISTS idx_documents_labels_gin ON documents USING GIN (labels);
CREATE INDEX IF NOT EXISTS idx_documents_category ON documents(doc_category);
CREATE INDEX IF NOT EXISTS idx_documents_source ON documents(source);
CREATE INDEX IF NOT EXISTS idx_documents_published_at ON documents(published_at);

-- HNSW index for cosine distance (pgvector ANN)
-- To tune build params: WITH (m=16, ef_construction=64)
CREATE INDEX IF NOT EXISTS idx_chunks_embedding_hnsw ON chunks USING hnsw (embedding vector_cosine_ops);

-- Touch trigger
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_documents_touch ON documents;
CREATE TRIGGER trg_documents_touch BEFORE UPDATE ON documents
FOR EACH ROW EXECUTE PROCEDURE touch_updated_at();
