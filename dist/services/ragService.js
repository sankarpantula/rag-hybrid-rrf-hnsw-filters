/*
  import pool from '../db/pool.js';
  import env from '../config/env.js';
  import { HybridSearchResult } from '../models/Document.js';
*/
/**
 * Hybrid retrieval (vector + keyword) + Weighted RRF
 * Uses pgvector cosine distance (<=>) and Postgres FTS (GIN).
 * Adds optional per-document metadata filters and HNSW tuning via SET LOCAL hnsw.ef_search.
 */
/*
  export async function hybridSearch(queryEmbedding: number[], queryText: string, topK = env.rag.topK, filters?: any): Promise<HybridSearchResult[]> {
    const wV = env.rag.weightVector;
    const wK = env.rag.weightKeyword;
    const rrfK = env.rag.rrfK;
    const client = await pool.connect();
    try {
      // Build optional metadata filters (applied to both vector & keyword CTEs via join to documents)
      const whereClauses: string[] = [];
      const params: any[] = [queryEmbedding, topK, queryText, wV, wK, rrfK];
      let p = 7; // next positional param index
      const add = (clause: string, value: any) => { whereClauses.push(clause.replace('$X', '$' + (p))); params.push(value); p++; };

      if (filters) {
        if (Array.isArray(filters.docIds) && filters.docIds.length > 0) { whereClauses.push(`d.id = ANY($${p}::int[])`); params.push(filters.docIds); p++; }
        if (filters.filenameLike) add(`d.filename ILIKE '%' || $X || '%'`, filters.filenameLike);
        if (Array.isArray(filters.mimetypes) && filters.mimetypes.length > 0) { whereClauses.push(`d.mimetype = ANY($${p}::text[])`); params.push(filters.mimetypes); p++; }
        if (Array.isArray(filters.labelsAny) && filters.labelsAny.length > 0) { whereClauses.push(`d.labels && $${p}::text[]`); params.push(filters.labelsAny); p++; }
        if (filters.category) add(`d.doc_category = $X`, filters.category);
        if (filters.source) add(`d.source = $X`, filters.source);
        if (filters.publishedFrom) add(`d.published_at >= $X::timestamptz`, filters.publishedFrom);
        if (filters.publishedTo) add(`d.published_at <= $X::timestamptz`, filters.publishedTo);
      }

      const whereSQL = whereClauses.length ? (' AND ' + whereClauses.join(' AND ')) : '';

      const sql = `
        SET LOCAL hnsw.ef_search = '${env.rag.hnswEfSearch}';
        WITH query_embedding AS (
          SELECT $1::vector as embedding
        ),
        vector_matches AS (
          SELECT c.id, c.document_id, c.content,
                1 - (c.embedding <=> (SELECT embedding FROM query_embedding)) AS vector_score,
                ROW_NUMBER() OVER (ORDER BY c.embedding <=> (SELECT embedding FROM query_embedding)) AS vector_rank
          FROM chunks c
          JOIN documents d ON d.id = c.document_id
          WHERE 1=1${whereSQL}
          ORDER BY c.embedding <=> (SELECT embedding FROM query_embedding)
          LIMIT $2
        ),
        keyword_matches AS (
          SELECT c.id, c.document_id, c.content,
                ts_rank(c.content_tsv, plainto_tsquery($3)) AS keyword_score,
                ROW_NUMBER() OVER (ORDER BY ts_rank(c.content_tsv, plainto_tsquery($3)) DESC) AS keyword_rank
          FROM chunks c
          JOIN documents d ON d.id = c.document_id
          WHERE c.content_tsv @@ plainto_tsquery($3)${whereSQL}
          ORDER BY keyword_score DESC
          LIMIT $2
        ),
        fused AS (
          SELECT
            COALESCE(vm.id, km.id) AS id,
            COALESCE(vm.document_id, km.document_id) AS document_id,
            COALESCE(vm.content, km.content) AS content,
            COALESCE(vm.vector_rank, 1000000000) AS vector_rank,
            COALESCE(km.keyword_rank, 1000000000) AS keyword_rank,
            ($4::float * (CASE WHEN vm.id IS NULL THEN 0 ELSE 1.0 / ($6 + vm.vector_rank) END)) +
            ($5::float * (CASE WHEN km.id IS NULL THEN 0 ELSE 1.0 / ($6 + km.keyword_rank) END)) AS rrf_score,
            COALESCE(vm.vector_score, 0) AS vector_score,
            COALESCE(km.keyword_score, 0) AS keyword_score
          FROM vector_matches vm
          FULL OUTER JOIN keyword_matches km ON vm.id = km.id
        )
        SELECT * FROM fused
        ORDER BY rrf_score DESC
        LIMIT $2;
      `;

      const { rows } = await client.query(sql, params);
      return rows as HybridSearchResult[];
    } finally {
      client.release();
    }
  }
*/
// BEFORE (problematic): one text string with "SET LOCAL ...; WITH ..."
//
// const sql = `
//   SET LOCAL hnsw.ef_search = '${env.rag.hnswEfSearch}';
//   WITH query_embedding AS ( ... )
//   ...
// `;
/**
 * Why this happened (quick recap)
  node‑postgres turns parameterized queries into prepared statements. If your SQL text contains more than one statement (semicolon-separated), PostgreSQL rejects it with the exact error you saw. Solution: one statement only, or split into separate client.query(...) calls. [node-postgres.com], [dba.stacke...change.com], [github.com]
  SET LOCAL needs a transaction block to be scoped correctly; otherwise it won’t behave as intended. That’s why Fix A uses BEGIN/COMMIT, and Fix B uses set_config(..., true) inside the statement.
 */
/** Fix-A
 * PostgreSQL’s SET grammar doesn’t accept a parameter placeholder there—so $1 is a syntax error in SET. Use the function set_config(name, value, is_local) instead of SET LOCAL, because set_config is a normal SQL function call and happily takes parameters. [postgresql.org], [dbi-services.com]
 * Also remember: SET LOCAL/set_config(..., true) only take effect inside a transaction; outside a transaction they don’t persist and can warn/do nothing. [stackoverflow.com], [github.com]
 */
import pool from '../db/pool.js';
import env from '../config/env.js';
// Fix A: transactional SET LOCAL via set_config()
// Ensures pgvector hnsw.ef_search is configured without multi-statement errors.
export async function hybridSearch(queryEmbedding, queryText, topK = env.rag.topK, filters) {
    const wV = env.rag.weightVector;
    const wK = env.rag.weightKeyword;
    const rrfK = env.rag.rrfK;
    const client = await pool.connect();
    try {
        const emb = `[${queryEmbedding.join(',')}]`;
        const whereClauses = [];
        const params = [emb, topK, queryText, wV, wK, rrfK];
        let p = 7;
        const add = (clause, value) => {
            whereClauses.push(clause.replace('$X', '$' + p));
            params.push(value);
            p++;
        };
        if (filters) {
            if (Array.isArray(filters.docIds) && filters.docIds.length > 0) {
                whereClauses.push(`d.id = ANY($${p}::int[])`);
                params.push(filters.docIds);
                p++;
            }
            if (filters.filenameLike)
                add(`d.filename ILIKE '%' || $X || '%'`, filters.filenameLike);
            if (Array.isArray(filters.mimetypes) && filters.mimetypes.length > 0) {
                whereClauses.push(`d.mimetype = ANY($${p}::text[])`);
                params.push(filters.mimetypes);
                p++;
            }
            if (Array.isArray(filters.labelsAny) && filters.labelsAny.length > 0) {
                whereClauses.push(`d.labels && $${p}::text[]`);
                params.push(filters.labelsAny);
                p++;
            }
            if (filters.category)
                add(`d.doc_category = $X`, filters.category);
            if (filters.source)
                add(`d.source = $X`, filters.source);
            if (filters.publishedFrom)
                add(`d.published_at >= $X::timestamptz`, filters.publishedFrom);
            if (filters.publishedTo)
                add(`d.published_at <= $X::timestamptz`, filters.publishedTo);
        }
        const whereSQL = whereClauses.length ? ' AND ' + whereClauses.join(' AND ') : '';
        const mainSql = `
      WITH query_embedding AS (
        SELECT $1::vector AS embedding
      ),
      vector_matches AS (
        SELECT c.id, c.document_id, c.content,
               1 - (c.embedding <=> (SELECT embedding FROM query_embedding)) AS vector_score,
               ROW_NUMBER() OVER (ORDER BY c.embedding <=> (SELECT embedding FROM query_embedding)) AS vector_rank
        FROM chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE 1=1${whereSQL}
        ORDER BY c.embedding <=> (SELECT embedding FROM query_embedding)
        LIMIT $2
      ),
      keyword_matches AS (
        SELECT c.id, c.document_id, c.content,
               ts_rank(c.content_tsv, plainto_tsquery($3)) AS keyword_score,
               ROW_NUMBER() OVER (ORDER BY ts_rank(c.content_tsv, plainto_tsquery($3)) DESC) AS keyword_rank
        FROM chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE c.content_tsv @@ plainto_tsquery($3)${whereSQL}
        ORDER BY keyword_score DESC
        LIMIT $2
      ),
      fused AS (
        SELECT
          COALESCE(vm.id, km.id) AS id,
          COALESCE(vm.document_id, km.document_id) AS document_id,
          COALESCE(vm.content, km.content) AS content,
          COALESCE(vm.vector_rank, 1000000000) AS vector_rank,
          COALESCE(km.keyword_rank, 1000000000) AS keyword_rank,
          ($4::float * (CASE WHEN vm.id IS NULL THEN 0 ELSE 1.0 / ($6 + vm.vector_rank) END)) +
          ($5::float * (CASE WHEN km.id IS NULL THEN 0 ELSE 1.0 / ($6 + km.keyword_rank) END)) AS rrf_score,
          COALESCE(vm.vector_score, 0) AS vector_score,
          COALESCE(km.keyword_score, 0) AS keyword_score
        FROM vector_matches vm
        FULL OUTER JOIN keyword_matches km ON vm.id = km.id
      )
      SELECT * FROM fused
      ORDER BY rrf_score DESC
      LIMIT $2
    `;
        await client.query('BEGIN');
        await client.query('SELECT set_config($1, $2, $3)', [
            'hnsw.ef_search',
            String(env.rag.hnswEfSearch),
            true
        ]);
        const { rows } = await client.query(mainSql, params);
        await client.query('COMMIT');
        return rows;
    }
    catch (e) {
        try {
            await client.query('ROLLBACK');
        }
        catch { }
        throw e;
    }
    finally {
        client.release();
    }
}
