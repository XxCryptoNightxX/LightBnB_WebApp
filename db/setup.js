const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { Pool } = require('pg');

async function prepare(pool, seed = true) {
  const files = seed ? ['schema.sql', 'seed.sql'] : ['schema.sql'];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(134020)');
    for (const file of files) {
      await client.query(await readFile(path.join(__dirname, file), 'utf8'));
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  prepare(pool).then(() => console.log('LightBnB schema and sample listings are ready.'))
    .catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => pool.end());
}

module.exports = { prepare };
