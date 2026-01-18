
import env from '../config/env.js';
import axios from 'axios';
import OpenAI from 'openai';

const openai = env.embeddingProvider === 'openai' ? new OpenAI({ apiKey: env.openai.apiKey }) : undefined;

export async function embedText(text: string, isQuery: boolean): Promise<number[]> {
  const normalized = text.trim();
  if (!normalized) return [];

  if (env.embeddingProvider === 'openai') {
    const res = await openai!.embeddings.create({ model: env.openai.embedModel, input: normalized });
    return res.data[0].embedding as number[];
  }

  const prefix = isQuery ? 'search_query: ' : 'search_document: ';
  const url = `${env.ollama.baseUrl}/api/embeddings`;
  const res = await axios.post(url, { model: env.ollama.embedModel, prompt: prefix + normalized }, { timeout: 60_000 });
  const vec = res.data.embedding || (res.data.data && res.data.data[0]);
  return vec as number[];
}
