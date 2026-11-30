import fs from 'fs';
import pg from 'pg';

const file = process.argv[2];
const sql = fs.readFileSync(file, 'utf8');

const client = new pg.Client({
  connectionString: process.env.NEON_URL,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
await client.query(sql);
await client.end();
console.log('Import OK :', file);