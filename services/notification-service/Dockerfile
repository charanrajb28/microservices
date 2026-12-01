FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/event-schemas/package.json packages/event-schemas/
COPY packages/logger/package.json packages/logger/
COPY packages/common-utils/package.json packages/common-utils/
COPY services/notification-service/package.json services/notification-service/

RUN npm install --workspace=@college-library/notification-service --workspace=@college-library/shared-types --workspace=@college-library/event-schemas --workspace=@college-library/logger --workspace=@college-library/common-utils

COPY packages/ packages/
COPY services/notification-service/ services/notification-service/

RUN npm run build:packages && npm run build -w @college-library/notification-service

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/event-schemas/dist ./packages/event-schemas/dist
COPY --from=builder /app/packages/event-schemas/package.json ./packages/event-schemas/
COPY --from=builder /app/packages/logger/dist ./packages/logger/dist
COPY --from=builder /app/packages/logger/package.json ./packages/logger/
COPY --from=builder /app/packages/common-utils/dist ./packages/common-utils/dist
COPY --from=builder /app/packages/common-utils/package.json ./packages/common-utils/
COPY --from=builder /app/services/notification-service/dist ./services/notification-service/dist
COPY --from=builder /app/services/notification-service/package.json ./services/notification-service/

USER node
EXPOSE 4006
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:4006/health || exit 1

CMD ["node", "services/notification-service/dist/index.js"]
