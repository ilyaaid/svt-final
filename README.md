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

| Вариант | СУБД | Оплата и тариф | Доступность | Источник |
| --- | --- | --- | --- | --- |
| Собственный VPS FirstByte (РФ), используется | PostgreSQL 17 в Docker | 289 ₽ за конфигурацию 1 CPU, 2 ГБ RAM, 30 ГБ диска, 1 IPv4 по панели FirstByte; оплачивает студент; действует до 20.12.2026 | Доступен в РФ | https://firstbyte.ru/info/faq/ |
| Timeweb Cloud, управляемый PostgreSQL (РФ) | PostgreSQL 14–18 | Платно: от 496 ₽/мес (1 CPU, 1 ГБ, 8 ГБ), публичный IP 200 ₽/мес. Пробный период не найден | Доступен в РФ | https://timeweb.cloud/services/postgresql, прайс от 15.12.2025 |
| Факультетский Helios (РФ, кафедра ВТ) | PostgreSQL 18.3, база `studs` на хосте `pg` | Бесплатно для студента, доступ на время учёбы | Доступен в РФ | https://se.ifmo.ru/courses/programming |

**Выбор — собственный VPS FirstByte:**

- Сервер уже работает, приложение доступно по HTTPS.
- Порт БД закрыт для интернета; проверяющий подключается через SSH-туннель.
- Роль проверяющего имеет доступ только к таблице `tasks`.
- Тариф оплачивает студент.

**Почему не другие варианты:**

- **Helios:** бесплатен, но доступен только через студенческую учётную запись по SSH. Создать отдельную ограниченную роль для проверяющего нельзя, а передавать основной аккаунт запрещено.
- **Timeweb Cloud:** бесплатного периода нет, минимальный пресет платный.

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
