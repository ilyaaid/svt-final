import { randomUUID } from 'node:crypto';
import { pool } from './db.js';

const taskColumns = `
  id::text AS id,
  owner_login AS "ownerLogin",
  title,
  done,
  run_id AS "runId",
  created_at AS "createdAt"
`;

function toTask(row) {
  return row ? { ...row, createdAt: row.createdAt.toISOString() } : null;
}

export async function createTask({ ownerLogin, title, runId }) {
  const result = await pool.query(
    `INSERT INTO tasks (id, owner_login, title, done, run_id, created_at)
     VALUES ($1, $2, $3, FALSE, $4, $5)
     RETURNING ${taskColumns}`,
    [randomUUID(), ownerLogin, title, runId, new Date()],
  );
  return toTask(result.rows[0]);
}

export async function listTasks(ownerLogin, runId) {
  const result = await pool.query(
    `SELECT ${taskColumns} FROM tasks
     WHERE owner_login = $1 AND run_id = $2
     ORDER BY created_at, id`,
    [ownerLogin, runId],
  );
  return result.rows.map(toTask);
}

export async function getTask(ownerLogin, id) {
  const result = await pool.query(
    `SELECT ${taskColumns} FROM tasks WHERE owner_login = $1 AND id = $2`,
    [ownerLogin, id],
  );
  return toTask(result.rows[0]);
}

export async function updateTask(ownerLogin, id, changes) {
  const fields = [];
  const values = [ownerLogin, id];
  if (Object.hasOwn(changes, 'title')) {
    values.push(changes.title);
    fields.push(`title = $${values.length}`);
  }
  if (Object.hasOwn(changes, 'done')) {
    values.push(changes.done);
    fields.push(`done = $${values.length}`);
  }
  const result = await pool.query(
    `UPDATE tasks SET ${fields.join(', ')}
     WHERE owner_login = $1 AND id = $2
     RETURNING ${taskColumns}`,
    values,
  );
  return toTask(result.rows[0]);
}

export async function deleteTask(ownerLogin, id) {
  const result = await pool.query(
    'DELETE FROM tasks WHERE owner_login = $1 AND id = $2',
    [ownerLogin, id],
  );
  return result.rowCount > 0;
}
