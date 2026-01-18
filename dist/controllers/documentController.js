import pool from '../db/pool.js';
import env from '../config/env.js';
import { extractText } from '../services/fileParserService.js';
import { chunkText } from '../services/chunkService.js';
import { embedText } from '../services/embeddingService.js';
import fs from 'fs';
import { sanitizeForPg } from '../services/textSanitizer.js';
export async function listDocuments(req, res) {
    const { rows } = await pool.query('SELECT * FROM documents ORDER BY created_at DESC');
    res.render('documents', { docs: rows });
}
export async function uploadDocument(req, res) {
    const file = req.file;
    if (!file)
        return res.status(400).send('File missing');
    const maxBytes = env.rag.maxFileSizeMB * 1024 * 1024;
    if (file.size > maxBytes)
        return res.status(400).send('File too large');
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const ins = await client.query('INSERT INTO documents(filename, mimetype, size_bytes, status) VALUES ($1,$2,$3,$4) RETURNING id', [file.originalname, file.mimetype, file.size, 'uploaded']);
        const docId = ins.rows[0].id;
        const text = await extractText(file.path, file.mimetype);
        const chunks = chunkText(text, env.rag.chunkSize, env.rag.chunkOverlap);
        /*for (let i = 0; i < chunks.length; i++) {
          const content = chunks[i];
          const embedding = await embedText(content, false);
          if (!embedding.length) continue;
          await client.query(
            'INSERT INTO chunks(document_id, chunk_index, content, content_tsv, embedding) VALUES ($1,$2,$3, to_tsvector($4, $3), $5)',
            [docId, i, content, env.tsvectorLanguage, embedding]
          );
        }*/
        for (let i = 0; i < chunks.length; i++) {
            let content = sanitizeForPg(chunks[i]);
            if (!content)
                continue; // skip empty after cleaning
            const embedding = await embedText(content, false);
            // Ensure we have numbers only
            if (!Array.isArray(embedding) || embedding.length === 0)
                continue;
            if (embedding.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
                throw new Error('Embedding contains non-finite values');
            }
            // OPTIONAL but strongly recommended: verify the dimension matches your schema
            // OpenAI text-embedding-3-small -> 1536 dims; nomic-embed-text -> 768 dims, etc.
            if (embedding.length !== env.embeddingDim) {
                throw new Error(`Embedding dimension mismatch. Got ${embedding.length}, expected ${env.embeddingDim}. ` +
                    `Set EMBEDDING_DIM accordingly and run: npm run prepare-db`);
            }
            // Convert to pgvector literal: "[v1, v2, ...]"
            const vecLiteral = `[${embedding.join(',')}]`;
            await client.query(`INSERT INTO chunks
          (document_id, chunk_index, content, content_tsv, embedding)
        VALUES
          ($1, $2, $3, to_tsvector($4, $3), $5::vector)`, [docId, i, content, env.tsvectorLanguage, vecLiteral]);
        }
        await client.query('UPDATE documents SET status=$1, updated_at=NOW() WHERE id=$2', ['processed', docId]);
        await client.query('COMMIT');
        res.redirect('/');
    }
    catch (err) {
        await client.query('ROLLBACK');
        console.error('process error', err);
        res.status(500).send('Failed to process document');
    }
    finally {
        try {
            await fs.promises.unlink(req.file.path);
        }
        catch { }
        client.release();
    }
}
export async function deleteDocument(req, res) {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id))
        return res.status(400).send('Invalid id');
    await pool.query('DELETE FROM documents WHERE id=$1', [id]);
    res.redirect('/');
}
