#!/bin/sh
set -eu

project_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
config="$project_dir/deploy.env"

if [ ! -f "$config" ]; then
  echo "Создайте deploy.env из deploy.env.example и заполните его." >&2
  exit 1
fi

. "$config"
: "${DEPLOY_USER:?Укажите DEPLOY_USER в deploy.env}"
: "${DEPLOY_HOST:?Укажите DEPLOY_HOST в deploy.env}"
remote="$DEPLOY_USER@$DEPLOY_HOST"

cd "$project_dir"
# Путь без ведущего "/" считается от домашней папки пользователя.
ssh "$remote" "mkdir -p projects/todo-students"
rsync -az \
  app db Dockerfile compose.yaml package.json package-lock.json \
  .dockerignore .env.example \
  "$remote:projects/todo-students/"

echo "Файлы загружены в ~/projects/todo-students на $DEPLOY_HOST."
echo "Если там ещё нет .env, создайте его из .env.example. Затем: docker compose up -d --build"
