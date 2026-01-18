import fs from 'fs/promises';
import path from 'path';
import removeMd from 'remove-markdown';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { sanitizeForPg } from './textSanitizer.js';
// Use typed import for pdf-parse (ambient declaration handles the types)
const pdfParse = (await import('pdf-parse')).default;
export async function extractText(filePath, mimetype) {
    const ext = path.extname(filePath).toLowerCase();
    let out = '';
    try {
        if (ext === '.pdf') {
            const data = await fs.readFile(filePath);
            const res = await pdfParse(data);
            out = res.text || '';
        }
        else if (ext === '.txt') {
            out = await fs.readFile(filePath, 'utf-8');
        }
        else if (ext === '.md') {
            out = removeMd(await fs.readFile(filePath, 'utf-8'));
        }
        else if (ext === '.json') {
            const raw = await fs.readFile(filePath, 'utf-8');
            out = JSON.stringify(JSON.parse(raw), null, 2);
        }
        else if (ext === '.docx') {
            const data = await fs.readFile(filePath);
            const res = await mammoth.extractRawText({ buffer: data });
            out = res.value || '';
        }
        else if (ext === '.doc') {
            // Legacy .doc is binary; do a best-effort decode and clean.
            // If this is noisy, consider rejecting .doc or using a specialized extractor.
            const buf = await fs.readFile(filePath);
            out = buf.toString('latin1'); // avoid inserting arbitrary UTF-8 sequences
            out = out.replace(/[^\x09\x0A\x20-\x7E]+/g, ' '); // strip non-printables except \t and \n
        }
        else if (ext === '.csv') {
            const content = await fs.readFile(filePath, 'utf-8');
            const parsed = Papa.parse(content, { delimiter: ',', skipEmptyLines: true });
            out = parsed.data.map((row) => row.join(' ')).join('\n');
        }
        else if (ext === '.xlsx') {
            const wb = XLSX.read(await fs.readFile(filePath));
            const texts = [];
            for (const name of wb.SheetNames) {
                const ws = wb.Sheets[name];
                const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
                rows.forEach(r => texts.push((r || []).join(' ')));
            }
            out = texts.join('\n');
        }
        else {
            out = await fs.readFile(filePath, 'utf-8');
        }
    }
    catch {
        out = '';
    }
    return sanitizeForPg(out);
}
