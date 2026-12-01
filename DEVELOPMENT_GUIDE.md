# Development Guide (`DEVELOPMENT_GUIDE.md`)

## Prerequisites
- Node.js 22+
- Docker & Docker Compose

## Local Setup (Host + Docker Infra)

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```
2. Build shared packages:
   ```bash
   npm run build:packages
   ```
3. Start local Postgres, Valkey, and Kafka:
   ```bash
   docker compose up -d postgres valkey kafka
   ```
4. Copy `.env.example` to `.env` and start services in dev mode:
   ```bash
   npm run dev -w @college-library/api-gateway
   npm run dev -w @college-library/user-service
   npm run dev -w @college-library/book-service
   npm run dev -w @college-library/borrowing-service
   npm run dev -w @college-library/reservation-service
   npm run dev -w @college-library/fine-service
   npm run dev -w @college-library/notification-service
   npm run dev:worker -w @college-library/notification-service
   npm run dev -w @college-library/frontend
   ```

## Running Tests

```bash
npm run build:packages
npm test
```
