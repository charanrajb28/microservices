FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/event-schemas/package.json packages/event-schemas/
COPY packages/logger/package.json packages/logger/
COPY packages/common-utils/package.json packages/common-utils/
COPY services/api-gateway/package.json services/api-gateway/
COPY services/auth-service/package.json services/auth-service/
COPY services/event-service/package.json services/event-service/
COPY services/booking-service/package.json services/booking-service/
COPY services/payment-service/package.json services/payment-service/

RUN npm install \
  --workspace=@college-library/shared-types \
  --workspace=@college-library/event-schemas \
  --workspace=@college-library/logger \
  --workspace=@college-library/common-utils \
  --workspace=@college-library/api-gateway \
  --workspace=@college-library/auth-service \
  --workspace=@college-library/event-service \
  --workspace=@college-library/booking-service \
  --workspace=@college-library/payment-service

COPY packages/ packages/
COPY services/ services/

RUN npm run build:packages \
  && npm run build -w @college-library/api-gateway \
  && npm run build -w @college-library/auth-service \
  && npm run build -w @college-library/event-service \
  && npm run build -w @college-library/booking-service \
  && npm run build -w @college-library/payment-service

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
COPY --from=builder /app/services/auth-service/dist ./services/auth-service/dist
COPY --from=builder /app/services/auth-service/package.json ./services/auth-service/
COPY --from=builder /app/services/event-service/dist ./services/event-service/dist
COPY --from=builder /app/services/event-service/package.json ./services/event-service/
COPY --from=builder /app/services/booking-service/dist ./services/booking-service/dist
COPY --from=builder /app/services/booking-service/package.json ./services/booking-service/
COPY --from=builder /app/services/payment-service/dist ./services/payment-service/dist
COPY --from=builder /app/services/payment-service/package.json ./services/payment-service/

COPY start-backend.mjs ./start-backend.mjs

USER node
EXPOSE 4000 4001 4002 4003 4004

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-4000}/health" || exit 1'

CMD ["node", "start-backend.mjs"]
