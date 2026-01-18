import { embedText } from '../services/embeddingService.js';
import { hybridSearch } from '../services/ragService.js';
import { generateAnswer } from '../services/llmService.js';
export async function ask(req, res) {
    try {
        const { question, filters } = req.body;
        if (!question || !question.trim()) {
            return res.status(400).json({ error: 'Invalid question' });
        }
        const qEmbed = await embedText(question, true);
        const results = await hybridSearch(qEmbed, question, undefined, filters);
        const contexts = results.slice(0, 8).map((r) => ({ content: r.content }));
        const answer = await generateAnswer(contexts, question);
        return res.json({ answer, contexts: results });
    }
    catch (err) {
        console.error('ask error', err);
        return res.status(500).json({ error: 'Failed to answer' });
    }
}
