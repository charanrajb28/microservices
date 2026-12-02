FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/event-schemas/package.json packages/event-schemas/
COPY packages/logger/package.json packages/logger/
COPY packages/common-utils/package.json packages/common-utils/
COPY services/api-gateway/package.json services/api-gateway/
COPY services/user-service/package.json services/user-service/
COPY services/book-service/package.json services/book-service/
COPY services/borrowing-service/package.json services/borrowing-service/
COPY services/reservation-service/package.json services/reservation-service/
COPY services/fine-service/package.json services/fine-service/

RUN npm install \
  --workspace=@college-library/shared-types \
  --workspace=@college-library/event-schemas \
  --workspace=@college-library/logger \
  --workspace=@college-library/common-utils \
  --workspace=@college-library/api-gateway \
  --workspace=@college-library/user-service \
  --workspace=@college-library/book-service \
  --workspace=@college-library/borrowing-service \
  --workspace=@college-library/reservation-service \
  --workspace=@college-library/fine-service

COPY packages/ packages/
COPY services/ services/

RUN npm run build:packages \
  && npm run build -w @college-library/api-gateway \
  && npm run build -w @college-library/user-service \
  && npm run build -w @college-library/book-service \
  && npm run build -w @college-library/borrowing-service \
  && npm run build -w @college-library/reservation-service \
  && npm run build -w @college-library/fine-service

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

COPY --from=builder /app/services/api-gateway/dist ./services/api-gateway/dist
COPY --from=builder /app/services/api-gateway/package.json ./services/api-gateway/
COPY --from=builder /app/services/user-service/dist ./services/user-service/dist
COPY --from=builder /app/services/user-service/package.json ./services/user-service/
COPY --from=builder /app/services/book-service/dist ./services/book-service/dist
COPY --from=builder /app/services/book-service/package.json ./services/book-service/
COPY --from=builder /app/services/borrowing-service/dist ./services/borrowing-service/dist
COPY --from=builder /app/services/borrowing-service/package.json ./services/borrowing-service/
COPY --from=builder /app/services/reservation-service/dist ./services/reservation-service/dist
COPY --from=builder /app/services/reservation-service/package.json ./services/reservation-service/
COPY --from=builder /app/services/fine-service/dist ./services/fine-service/dist
COPY --from=builder /app/services/fine-service/package.json ./services/fine-service/

COPY start-backend.mjs ./start-backend.mjs

USER node
EXPOSE 4000 4001 4002 4003 4004 4005

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-4000}/health" || exit 1'

CMD ["node", "start-backend.mjs"]
