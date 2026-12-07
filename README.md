# Список дел

Приложение на Express с PostgreSQL и простым интерфейсом на Bootstrap. Стили
Bootstrap загружаются с CDN, поэтому для их отображения нужен интернет.
Дела хранятся в таблице `tasks` и сохраняются после перезапуска приложения.

## Локальный запуск

Для запуска без Docker нужны Node.js 20.6+ и работающий PostgreSQL 13+.
**pgAdmin — клиент для управления БД, а не сам сервер PostgreSQL.**

```sh
npm install
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

В `.env` укажите логин и ФИО из Moodle, положите вывод последней команды в
`API_TOKEN` и настройте `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`
под свой PostgreSQL. Файл `.env` не публикуется.

### Если PostgreSQL уже установлен

В pgAdmin подключитесь к серверу PostgreSQL, создайте базу `todo_students`
(или укажите другое имя в `.env`). Выберите эту базу, откройте **Query Tool**,
вставьте содержимое [db/schema.sql](db/schema.sql) и выполните его. Проверьте,
что появилась таблица `tasks`. Учётная запись из `.env` должна иметь права на
чтение и изменение этой таблицы.

### Если сервера PostgreSQL пока нет

При установленном и запущенном Docker можно поднять приложение и PostgreSQL
вместе:

```sh
docker compose up -d --build
```

Compose возьмёт имя базы, пользователя, пароль и порт из `.env`. При первом
создании тома PostgreSQL выполнит `db/schema.sql`. В pgAdmin этот сервер доступен по
адресу `localhost`, порту `PGPORT`, с базой `PGDATABASE`, пользователем `PGUSER`
и паролем `PGPASSWORD`. Если порт 5432 уже занят, измените `PGPORT` в `.env`.
Приложение уже доступно на `http://localhost:<PORT>` (по умолчанию 3000); отдельно `npm start`
при таком запуске не нужен.

Если используете свой сервер PostgreSQL и запускаете Node.js без Docker,
после подготовки БД выполните:

```sh
npm start
```

Откройте `http://localhost:3000` и введите API-токен из `.env`. Приложение при
старте проверяет соединение и наличие таблицы `tasks`; если проверка не прошла,
оно выведет причину и не запустит HTTP-сервер.

## Размещение на своём сервере

На сервере нужен Docker с Compose и `rsync`; на локальном компьютере — SSH и
`rsync`. Серверный код находится в `app/`, а HTML и JavaScript интерфейса —
в `app/frontend/`; Express отдаёт их как статические файлы.

Один раз создайте локальный `deploy.env` (он не публикуется и на сервер не
попадает) и укажите пользователя и адрес сервера:

```sh
cp deploy.env.example deploy.env
```

Затем из корня проекта запустите:

```sh
./deploy.sh
```

Скрипт одной командой `rsync` копирует приложение (`app`, `db`, `Dockerfile`,
`compose.yaml`, `package*.json`, `.dockerignore`, `.env.example`) в папку
`~/projects/todo-students` пользователя на сервере. Локальные `.env`, `deploy.env`,
`deploy.sh` и README не передаются, лишние файлы на сервере не удаляются.

При первом деплое на сервере создайте `~/projects/todo-students/.env` из `.env.example`
и заполните его — один раз. Дальше запускайте на сервере сами:

```sh
cd ~/projects/todo-students && docker compose up -d --build
```

Compose
запускает два сервиса: `app` (Express, который отдаёт и HTML, и API) и
`postgres`. Внутри Docker приложение обращается к БД по имени `postgres`;
снаружи порт приложения доступен только на `127.0.0.1:<PORT>`. Данные БД лежат
в отдельном томе `postgres_data` и остаются при пересоздании контейнера.

Если в существующем Caddyfile уже есть `reverse_proxy 127.0.0.1:3000` для
нужного адреса, его менять не нужно. Иначе добавьте блок для своего домена:

```caddyfile
todo.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

Замените `todo.example.com` на свой домен и, если изменили `PORT`, укажите
тот же порт в `reverse_proxy`. Затем перезагрузите конфигурацию Caddy.
Для работы после перезагрузки сервера службы Docker и Caddy должны быть
включены в автозапуск. У обоих контейнеров задано `restart: unless-stopped`.
БД опубликована только на `127.0.0.1:5432`; порт 5432 в `ufw` закрыт, а
проверяющий подключается через ограниченный SSH-туннель (см. ниже).

Не удаляйте том `postgres_data`, если нужно сохранить дела; для надёжности
сделайте резервную копию БД. Посмотреть состояние после загрузки можно командой
`cd ~/projects/todo-students && docker compose ps` на сервере.

### Доступ проверяющего к БД

Порт Postgres в интернет не открыт. Проверяющий подключается через
ограниченный SSH-туннель:

- Linux-пользователь `checker` без shell; в его `~/.ssh/authorized_keys`
  стоит `restrict,port-forwarding,permitopen="127.0.0.1:5432"` и публичный
  ключ, то есть разрешён только проброс на `127.0.0.1:5432`.
- Роль Postgres `checker` (`db/checker.sql`) имеет только `SELECT`, `INSERT`,
  `UPDATE`, `DELETE` на таблицу `tasks`; создавать и удалять объекты нельзя.
  Суперпользователь `POSTGRES_USER` из `.env` проверяющему не передаётся.

Роль создаётся (и пароль меняется) на сервере из каталога проекта:

```sh
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -v ON_ERROR_STOP=1 -v checker_password=НОВЫЙ_ПАРОЛЬ' < db/checker.sql
```

Подключение проверяющего: `ssh -i id_ed25519 -N -L 15432:127.0.0.1:5432
checker@<сервер>`, затем БД `todo_students` на `127.0.0.1:15432`, пользователь
`checker`. Ключ, пароль и инструкция лежат локально в `checker-access/`
(папка не публикуется).

## API и данные

Все `/api/` требуют `Authorization: Bearer <API_TOKEN>`. Только `GET /login/`
доступен без токена и возвращает логин как `text/plain`. `GET /api/author/`
возвращает логин и ФИО. Дела доступны через `POST /api/tasks/`,
`GET /api/tasks/?runId=manual`, `GET /api/tasks/:id/`,
`PATCH /api/tasks/:id/`, `DELETE /api/tasks/:id/`.

POST принимает `title` и `runId`. Сервер сам задаёт `id`, `ownerLogin`,
`done=false`, `createdAt`. PATCH принимает `title` и/или `done`. Через интерфейс
нужно создать дело `Итоговая работа 24.10.2026: <логин Moodle>` с `runId=manual`.

| Поле API | Столбец PostgreSQL | Тип |
| --- | --- | --- |
| `id` | `id` | `uuid` |
| `ownerLogin` | `owner_login` | `text` |
| `title` | `title` | `text` |
| `done` | `done` | `boolean` |
| `runId` | `run_id` | `text` |
| `createdAt` | `created_at` | `timestamptz` |

`createdAt` в API — строка UTC ISO 8601. Доступ преподавателю к размещённой БД,
HTTPS-адрес и сравнение площадок размещения ещё предстоит подготовить.
# svt-final
