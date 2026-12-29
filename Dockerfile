FROM node:22-slim AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-slim AS server
WORKDIR /app/server
COPY server/package*.json ./
# The MongoDB test binary is not needed to compile.
ENV MONGOMS_DISABLE_POSTINSTALL=1
RUN npm ci
COPY server/tsconfig.json ./
COPY server/src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app/server
COPY --from=server /app/server/package.json ./
COPY --from=server /app/server/node_modules ./node_modules
COPY --from=server /app/server/dist ./dist
COPY --from=client /app/client/dist ../client/dist
USER node
EXPOSE 4000
CMD ["node", "dist/index.js"]
