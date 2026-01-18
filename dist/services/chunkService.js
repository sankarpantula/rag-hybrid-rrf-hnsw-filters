export function chunkText(text, chunkSize = 1200, overlap = 200) {
    const clean = (text || '').replace(/\s+/g, ' ').trim();
    if (!clean)
        return [];
    const sentences = clean.split(/(?<=[\.!?])\s+/g);
    const chunks = [];
    let current = '';
    for (const s of sentences) {
        if ((current + ' ' + s).length <= chunkSize) {
            current = current ? current + ' ' + s : s;
        }
        else {
            if (current)
                chunks.push(current);
            const carry = current.slice(Math.max(0, current.length - overlap));
            current = carry ? carry + ' ' + s : s;
            if (current.length > chunkSize) {
                for (let i = 0; i < current.length; i += chunkSize) {
                    chunks.push(current.slice(i, i + chunkSize));
                }
                current = '';
            }
        }
    }
    if (current)
        chunks.push(current);
    return chunks;
}
