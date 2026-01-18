
import app from './app.js';
import pool from './db/pool.js';

const PORT = process.env.PORT || 3000;

pool
  .query('SELECT 1')
  .then(() => {
    app.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
  })
  .catch((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('DB connection failed', msg);
    process.exit(1);
  });
