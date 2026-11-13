import { readFile } from 'node:fs/promises';
import { pool } from './pool.js';
import { seedDatabase } from './seed.js';

export async function initializeDatabase() {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  const seeded = await seedDatabase();
  return seeded;
}
