import env from '../config/env.js';
import axios from 'axios';
import OpenAI from 'openai';
const openai = env.llmProvider === 'openai' ? new OpenAI({ apiKey: env.openai.apiKey }) : undefined;
export async function generateAnswer(contexts, question) {
    const sys = `
  You are a factual assistant. You must answer the question STRICTLY and ONLY using the information provided in the <context>.

  RULES:
  1. If the answer is in the context, quote or paraphrase ONLY that information.
  2. If the information is NOT in the context, respond with:
    “I don't know based on the provided context.”
  3. DO NOT use outside knowledge.
  4. DO NOT guess or invent anything.
  5. DO NOT add assumptions or examples.
  6. Think step-by-step about whether the context actually contains the answer.
  `;
    //const sys = `You are a helpful assistant. Answer the question strictly using the provided context snippets. If the answer isn't in the context, say you don't know.`;
    const contextText = contexts
        .map((c, i) => `# Chunk ${i + 1}\n${c.content}`)
        .join('\n\n');
    const user = `<context> ${contextText} </context> <question> ${question} </question>`;
    if (env.llmProvider === 'openai') {
        const res = await openai.chat.completions.create({
            model: env.openai.chatModel,
            messages: [
                { role: 'system', content: sys },
                { role: 'user', content: `Context:
${contextText}

Question: ${question}` }
            ],
            temperature: 0
        });
        return res.choices[0].message?.content || '';
    }
    const url = `${env.ollama.baseUrl}/api/chat`;
    const res = await axios.post(url, {
        model: env.ollama.llmModel,
        messages: [{ role: 'system', content: sys }, { role: 'user', content: `Context:
${contextText}

Question: ${question}` }],
        stream: false
    }, { timeout: 180_000 });
    return res.data?.message?.content || res.data?.response || '';
}
