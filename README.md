# Список дел

Приложение на Express 5 с PostgreSQL 17 и простым интерфейсом на HTML, JavaScript и Bootstrap. Дела хранятся в таблице `tasks` и сохраняются после перезапуска. Express отдаёт интерфейс и API, HTTPS обеспечивает Caddy.

Адрес приложения: https://aleldm.ru

## Версии

| Компонент | Версия |
| --- | --- |
| Node.js | 24.6.0 (указано в `package.json` в поле `engines`, в `.nvmrc` и в `Dockerfile`) |
| Express | 5.1 |
| PostgreSQL | 17 (`postgres:17-alpine`), требуется 13+ |
| Драйвер `pg` | 8.x |

## Структура

Приложение разделено на маршруты, слой доступа к данным и интерфейс. Все SQL-запросы находятся в `taskStore.js`, поэтому маршруты не зависят от конкретного способа хранения. Файлы:

- `app/server.js` — запуск и проверка БД при старте;
- `app/app.js` — маршруты API, валидация, проверка токена;
- `app/taskStore.js` — SQL-запросы к `tasks`;
- `app/db.js` — пул подключений `pg`;
- `app/frontend/` — HTML и JavaScript интерфейса;
- `db/schema.sql` — схема, выполняется при первом создании тома;
- `db/checker.sql` — роль проверяющего;
- `compose.yaml` — приложение и PostgreSQL.

## Схема данных

| Поле API | Столбец PostgreSQL | Тип |
| --- | --- | --- |
| `id` | `id` | `uuid` |
| `ownerLogin` | `owner_login` | `text` |
| `title` | `title` | `text` |
| `done` | `done` | `boolean` |
| `runId` | `run_id` | `text` |
| `createdAt` | `created_at` | `timestamptz` |

Сервер сам задаёт `id`, `ownerLogin`, `createdAt` и начальное `done=false`. `ownerLogin` берётся из `MOODLE_LOGIN`, из тела запроса он не принимается. `createdAt` отдаётся строкой UTC в формате ISO 8601.

## Размещение БД

| Вариант | СУБД | Оплата и тариф | Ограничения | Наша проверка (7 декабря 2026) | Источник |
| --- | --- | --- | --- | --- | --- |
| Собственный VPS FirstByte (РФ), используется | PostgreSQL 17 в Docker | 289 ₽ за конфигурацию 1 CPU, 2 ГБ RAM, 30 ГБ диска, 1 IPv4 по панели FirstByte; оплачивает студент; действует до 20.12.2026 | Ресурсы тарифа; увеличение только через техподдержку | Сервис отвечает по HTTPS, страница тарифов открывается | https://firstbyte.ru/info/faq/ |
| Timeweb Cloud, управляемый PostgreSQL (РФ) | PostgreSQL 14–18 | Платно: от 496 ₽/мес (1 CPU, 1 ГБ, 8 ГБ), публичный IP 200 ₽/мес. Пробный период не найден | Минимальный пресет: одна база и один пользователь | Страница тарифов открывается, аккаунт не создавался | https://timeweb.cloud/services/postgresql, прайс от 15.12.2025 |
| Факультетский Helios (РФ, кафедра ВТ) | PostgreSQL 18.3, база `studs` на хосте `pg` | Бесплатно для студента, доступ на время учёбы | Только через SSH на порт 2222 со студенческой учётной записью; отдельной ограниченной роли для проверяющего нет | Вход по SSH выполнен, `psql -h pg -d studs` подключается под своим логином, таблиц в базе пока нет | https://se.ifmo.ru/courses/programming |

**Выбор.** Выбран собственный VPS. Он уже работает, и на нём полностью контролируется доступ: порт БД закрыт для интернета, роль проверяющего ограничена таблицей `tasks`, а проверка проходит через SSH-туннель. Helios бесплатен и доступен, но работает только через студенческую учётную запись по SSH. Отдельная ограниченная роль только для таблицы `tasks` там не предусмотрена, а основной аккаунт Helios передавать запрещено, поэтому Helios не подошёл. Timeweb не даёт бесплатного периода, а его минимальный пресет тоже платный. Минус выбранного варианта в том, что тариф оплачивает студент.

## Запуск

Локально с Docker:

```sh
npm install
cp .env.example .env   # заполните значения
docker compose up -d --build
```

Приложение будет доступно на `http://localhost:3000`, токен берётся из `API_TOKEN`. При старте приложение проверяет соединение с PostgreSQL и наличие таблицы `tasks`. Если проверка не проходит, оно выводит причину и не запускает HTTP-сервер, поэтому ошибку видно в `docker compose logs app`.

Без Docker, с собственным PostgreSQL:

```sh
psql -U postgres -d todo_students -f db/schema.sql
npm start
```

Деплой на сервер:

```sh
cp deploy.env.example deploy.env   # укажите DEPLOY_USER и DEPLOY_HOST
./deploy.sh
ssh USER@HOST 'cd ~/projects/todo-students && docker compose up -d --build'
```

При первом деплое создайте `.env` на сервере из `.env.example` и заполните его один раз.

## Доступ проверяющего

Порт PostgreSQL закрыт снаружи. Проверяющий подключается через SSH-туннель к `127.0.0.1:5432` на сервере. Пользователь SSH без shell и может пробрасывать только порт БД. Роль `checker` в PostgreSQL имеет `SELECT`, `INSERT`, `UPDATE` и `DELETE` только на `tasks`. Создание роли:

```sh
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -v checker_password=PASSWORD' < db/checker.sql
```

Ключ, пароль и инструкция передаются преподавателю отдельно и в репозиторий не входят. API доступен по HTTPS, все запросы к `/api/` требуют `Authorization: Bearer <токен>`.
