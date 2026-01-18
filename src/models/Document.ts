
export type Provider = 'openai' | 'ollama';

export interface DocumentRow {
  id: number;
  filename: string;
  mimetype: string | null;
  size_bytes: number | null;
  status: 'uploaded' | 'processed' | 'failed';
  created_at: string; // ISO
  updated_at: string; // ISO
  title?: string | null;
  author?: string | null;
  source?: string | null;
  doc_category?: string | null;
  labels?: string[] | null;
  published_at?: string | null;
}

export interface ChunkRow {
  id: number;
  document_id: number;
  chunk_index: number;
  content: string;
}

export interface HybridSearchResult {
  id: number;
  document_id: number;
  content: string;
  vector_rank: number;
  keyword_rank: number;
  rrf_score: number;
  vector_score: number;
  keyword_score: number;
}
