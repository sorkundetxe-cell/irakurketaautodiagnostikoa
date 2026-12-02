FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:20-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/drizzle ./drizzle
COPY --from=deps /app/node_modules ./node_modules
COPY scripts/migrate.ts ./scripts/migrate.ts
USER node
EXPOSE 3000
# Migrazio ez-suntsitzaileak aplikatu eta zerbitzaria abiarazi
CMD ["sh", "-c", "npx tsx scripts/migrate.ts && node server.js"]
