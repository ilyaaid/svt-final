import { timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createTask, deleteTask, getTask, listTasks, updateTask } from './taskStore.js';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const runIdPattern = /^[A-Za-z0-9_-]{1,64}$/;

function error(res, status, message) {
  return res.status(status).json({ error: message });
}

function validFields(body, allowed) {
  return body !== null && typeof body === 'object' && !Array.isArray(body)
    && Object.keys(body).every((key) => allowed.includes(key));
}

function validTitle(title) {
  return typeof title === 'string' && title.trim().length >= 1 && title.trim().length <= 200;
}

function tokenMatches(header, expected) {
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const actual = Buffer.from(header.slice(7));
  const wanted = Buffer.from(expected);
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

export function createApp({ login, fullName, token }) {
  if (!login || !fullName || !token || token === 'replace_with_a_random_secret') {
    throw new Error('Задайте MOODLE_LOGIN, MOODLE_FULL_NAME и API_TOKEN в .env');
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.static(fileURLToPath(new URL('./frontend/', import.meta.url))));

  app.get('/login/', (_req, res) => {
    res.type('text/plain').send(login);
  });

  app.use('/api', (req, res, next) => {
    if (!tokenMatches(req.get('Authorization'), token)) return error(res, 401, 'Неверный или отсутствующий токен');
    next();
  });
  app.use('/api', express.json({ limit: '16kb' }));

  app.get('/api/author/', (_req, res) => {
    res.json({ login, fullName });
  });

  app.post('/api/tasks/', async (req, res) => {
    const body = req.body;
    if (!validFields(body, ['title', 'runId']) || !validTitle(body.title)
      || typeof body.runId !== 'string' || !runIdPattern.test(body.runId)) {
      return error(res, 400, 'Неверные данные дела');
    }
    const task = await createTask({ ownerLogin: login, title: body.title.trim(), runId: body.runId });
    return res.status(201).json(task);
  });

  app.get('/api/tasks/', async (req, res) => {
    if (typeof req.query.runId !== 'string' || !runIdPattern.test(req.query.runId)) {
      return error(res, 400, 'Укажите корректный runId');
    }
    return res.json(await listTasks(login, req.query.runId));
  });

  app.param('id', (req, res, next, id) => {
    if (!uuidPattern.test(id)) return error(res, 400, 'Неверный UUID');
    next();
  });

  app.get('/api/tasks/:id/', async (req, res) => {
    const task = await getTask(login, req.params.id);
    return task ? res.json(task) : error(res, 404, 'Дело не найдено');
  });

  app.patch('/api/tasks/:id/', async (req, res) => {
    const body = req.body;
    if (!validFields(body, ['title', 'done']) || Object.keys(body).length === 0
      || (Object.hasOwn(body, 'title') && !validTitle(body.title))
      || (Object.hasOwn(body, 'done') && typeof body.done !== 'boolean')) {
      return error(res, 400, 'Неверные данные дела');
    }
    const changes = { ...body };
    if (Object.hasOwn(changes, 'title')) changes.title = changes.title.trim();
    const task = await updateTask(login, req.params.id, changes);
    return task ? res.json(task) : error(res, 404, 'Дело не найдено');
  });

  app.delete('/api/tasks/:id/', async (req, res) => {
    return await deleteTask(login, req.params.id)
      ? res.status(204).end()
      : error(res, 404, 'Дело не найдено');
  });

  app.use('/api', (_req, res) => error(res, 404, 'Маршрут не найден'));
  app.use((err, req, res, next) => {
    if (!req.path.startsWith('/api')) return next(err);
    if (err instanceof SyntaxError && 'body' in err) return error(res, 400, 'Неверный JSON');
    if (err.type === 'entity.too.large') return error(res, 400, 'Слишком большой JSON');
    console.error(err);
    return error(res, 503, 'Сервис временно недоступен');
  });

  return app;
}
