import dotenv from 'dotenv';
dotenv.config();
const env = {
    dbUrl: process.env.DATABASE_URL,
    embeddingDim: parseInt(process.env.EMBEDDING_DIM || '1536', 10),
    tsvectorLanguage: process.env.TSVECTOR_LANGUAGE || 'english',
    embeddingProvider: (process.env.EMBEDDING_PROVIDER || 'openai'),
    llmProvider: (process.env.LLM_PROVIDER || 'openai'),
    openai: {
        apiKey: process.env.OPENAI_API_KEY || '',
        embedModel: process.env.OPENAI_EMBED_MODEL || 'text-embedding-3-small',
        chatModel: process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini',
    },
    ollama: {
        baseUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
        embedModel: process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text',
        llmModel: process.env.OLLAMA_LLM_MODEL || 'llama3.1:8b',
    },
    rag: {
        topK: parseInt(process.env.TOP_K || '8', 10),
        rrfK: parseInt(process.env.RRF_K || '60', 10),
        weightVector: parseFloat(process.env.RRF_WEIGHT_VECTOR || '0.7'),
        weightKeyword: parseFloat(process.env.RRF_WEIGHT_KEYWORD || '0.3'),
        chunkSize: parseInt(process.env.CHUNK_SIZE_CHARS || '1200', 10),
        chunkOverlap: parseInt(process.env.CHUNK_OVERLAP_CHARS || '200', 10),
        maxFileSizeMB: parseInt(process.env.MAX_DOC_FILE_SIZE_MB || '25', 10),
        hnswEfSearch: parseInt(process.env.HNSW_EF_SEARCH || '100', 10)
    }
};
if (!env.dbUrl) {
    throw new Error('DATABASE_URL missing in environment');
}
export default env;
