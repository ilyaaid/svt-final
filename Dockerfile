FROM node:24.6.0-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY app ./app

EXPOSE 3000
CMD ["node", "app/server.js"]
