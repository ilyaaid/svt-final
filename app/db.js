import pg from 'pg';

const required = ['PGHOST', 'PGPORT', 'PGDATABASE', 'PGUSER'];
const missing = required.filter((name) => !process.env[name]);
if (missing.length > 0) {
  throw new Error(`Укажите настройки PostgreSQL в .env: ${missing.join(', ')}`);
}

const port = Number(process.env.PGPORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PGPORT должен быть номером порта от 1 до 65535');
}

export const pool = new pg.Pool({
  host: process.env.PGHOST,
  port,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  max: 5,
});

export async function ensureDatabaseReady() {
  await pool.query('SELECT id FROM tasks LIMIT 0');
}
