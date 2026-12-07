import { createApp } from './app.js';
import { ensureDatabaseReady, pool } from './db.js';

const port = Number(process.env.PORT || 3000);
const app = createApp({
  login: process.env.MOODLE_LOGIN,
  fullName: process.env.MOODLE_FULL_NAME,
  token: process.env.API_TOKEN,
});

try {
  await ensureDatabaseReady();
  app.listen(port, () => {
    console.log(`Приложение запущено: http://localhost:${port}`);
  });
} catch (error) {
  console.error(`Не удалось подключиться к PostgreSQL или найти таблицу tasks: ${error.message}`);
  await pool.end();
  process.exitCode = 1;
}
