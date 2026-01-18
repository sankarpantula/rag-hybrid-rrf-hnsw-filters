import fs from 'fs';
import path from 'path';
import pool from '../db/pool.js';
import env from '../config/env.js';
async function main() {
    const sqlTemplate = fs.readFileSync(path.join(process.cwd(), 'scripts', 'init_db.sql'), 'utf-8');
    const sql = sqlTemplate.replace(/<EMBEDDING_DIM>/g, String(env.embeddingDim));
    console.log('Initializing schema with EMBEDDING_DIM =', env.embeddingDim);
    await pool.query(sql);
    console.log('Database initialized.');
}
main().then(() => process.exit(0)).catch(err => { console.error(err); process.exit(1); });
