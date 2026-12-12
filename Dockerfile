# SuaraAI on Google Cloud Run: build the site and the API, then serve both
# from one small Node server.

FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm run build:server

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=build /app/dist ./dist
COPY --from=build /app/server-dist ./server-dist
COPY --from=build /app/server.mjs ./server.mjs
EXPOSE 8080
USER node
CMD ["node", "server.mjs"]
