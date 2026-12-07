# ShowBook — Distributed Event Ticketing & Seat-Locking Platform

ShowBook is an event-driven microservices platform for movie & live-event ticketing, featuring **Valkey distributed seat locking**, **Apache Kafka Saga orchestration with Dead Letter Queues (DLQ)**, **database-per-service PostgreSQL isolation**, and **YbeVault payment settlement**.

---

## Architecture Overview

```mermaid
flowchart LR
  FE["Frontend (Next.js :3000)"] --> GW["API Gateway (:4000)"]
  GW --> AUTH["Auth Service (:4001)"]
  GW --> EVT["Event & Seat-Lock Service (:4002)"]
  GW --> BKG["Booking & Ticket Service (:4003)"]
  GW --> PAY["Payment Saga Service (:4004)"]

  AUTH --> PG1[("users_db")]
  EVT --> PG2[("events_db")]
  BKG --> PG3[("bookings_db")]
  PAY --> PG4[("payments_db")]

  EVT <--> VK[("Valkey / Redis\nSeat Locks")]
  EVT <--> KF{{"Apache Kafka\nSaga + DLQ"}}
  BKG <--> KF
  PAY <--> KF
  PAY <--> YV["YbeVault Gateway"]
```

### Services & Ports

| Component | Workspace / Directory | Default Port | Database | Responsibility |
| --- | --- | --- | --- | --- |
| **API Gateway** | `backend/services/api-gateway` | `4000` | — | JWT verification, rate limiting, reverse proxy to internal services |
| **Auth Service** | `backend/services/auth-service` | `4001` | `users_db` | User registration, login, JWT access/refresh tokens, RBAC (`USER`, `ADMIN`) |
| **Event Service** | `backend/services/event-service` | `4002` | `events_db` | Theaters, screens, shows, seat maps, Valkey distributed seat locks (`TTL`) |
| **Booking Service** | `backend/services/booking-service` | `4003` | `bookings_db` | Booking lifecycle (`PENDING` → `CONFIRMED` / `CANCELLED`), ticket & QR codes |
| **Payment Service** | `backend/services/payment-service` | `4004` | `payments_db` | Kafka payment saga, YbeVault merchant config, checkout intents & verification |
| **Frontend** | `frontend/` | `3000` | — | Landing page, Login/Register, Customer Booking Portal, Admin Studio |

---

## Tech Stack & Requirements

### Prerequisites
- **Node.js** `>= 22` (Docker image uses `node:22-alpine`) & **npm**
- **Docker** & **Docker Compose** (recommended for local infrastructure: PostgreSQL, Valkey, Kafka)
- **PostgreSQL 16** (local Docker or managed **Aiven PostgreSQL**)
- **Valkey 8 / Redis** (local Docker or managed Valkey/Redis)
- **Apache Kafka 3.9+** (local Docker KRaft or managed **Aiven Kafka**)
- **YbeVault** merchant account (for live payment gateway integration)

### Core Technologies
- **Backend:** TypeScript `5.8`, Node.js, Express `4`, Zod, `pg`, `kafkajs`, `bcryptjs`, `jsonwebtoken`, Vitest
- **Shared Packages (`backend/packages/`):** `@college-library/shared-types`, `@college-library/event-schemas`, `@college-library/logger`, `@college-library/common-utils`
- **Frontend:** Next.js `16.5` (App Router + Turbopack), React `19`, Tailwind CSS `4`, TypeScript `5`

---

## Repository Structure

```text
.
├── backend/
│   ├── infrastructure/
│   │   ├── kafka/topics.sh
│   │   └── postgres/init-databases.sql
│   ├── packages/
│   │   ├── common-utils/
│   │   ├── event-schemas/
│   │   ├── logger/
│   │   └── shared-types/
│   ├── services/
│   │   ├── api-gateway/
│   │   ├── auth-service/
│   │   ├── booking-service/
│   │   ├── event-service/
│   │   └── payment-service/
│   ├── .env.example
│   ├── docker-compose.yml
│   ├── Dockerfile
│   ├── package.json
│   └── start-backend.mjs        # Single-process supervisor for all 5 backend services
├── frontend/
│   ├── app/
│   │   ├── page.tsx             # Platform landing page
│   │   ├── login/
│   │   ├── dashboard/user/      # Customer booking portal & tickets
│   │   └── dashboard/admin/     # Admin studio (theaters, shows, YbeVault config)
│   └── package.json
└── README.md
```

---

## Pre-Configurations & External Service Setups

If you are deploying to the cloud or connecting to managed services instead of local Docker containers, configure the following providers first.

### 1. Aiven PostgreSQL (Database-per-Service)
ShowBook uses a single `DATABASE_BASE_URL` and each microservice appends its own database name (`/users_db`, `/events_db`, `/bookings_db`, `/payments_db`).

1. Create a **PostgreSQL** service on [Aiven](https://aiven.io/).
2. Create the four logical databases (see `backend/infrastructure/postgres/init-databases.sql`):
   ```sql
   CREATE DATABASE users_db;
   CREATE DATABASE events_db;
   CREATE DATABASE bookings_db;
   CREATE DATABASE payments_db;
   ```
3. Copy your Aiven Service URI without the default database suffix, e.g.:
   ```env
   DB_SSL=true
   DATABASE_BASE_URL=postgres://<USER>:<PASSWORD>@<HOST>:<PORT>?sslmode=require
   ```
   *(For local Docker PostgreSQL, `init-databases.sql` creates all 4 databases automatically with `DB_SSL=false`.)*

### 2. Aiven Apache Kafka (Saga & DLQ Topics)
The Booking, Payment, and Event services communicate asynchronously over Kafka using an outbox pattern.

1. Create an **Apache Kafka** service on [Aiven](https://aiven.io/) and enable **SASL** (`scram-sha-256`) + **SSL**.
2. Download the **Project CA Certificate** (`ca.pem`) from the Aiven console.
3. Ensure auto-topic creation is enabled in Aiven Kafka (or pre-create these topics and their `.dlq` counterparts from `backend/packages/event-schemas/src/index.ts`):
   - `booking.created` (`booking.created.dlq`)
   - `payment.succeeded` (`payment.succeeded.dlq`)
   - `payment.failed` (`payment.failed.dlq`)
   - `booking.confirmed` (`booking.confirmed.dlq`)
   - `booking.cancelled` (`booking.cancelled.dlq`)
4. Set the Kafka variables in `backend/.env`:
   ```env
   KAFKA_BROKERS=<HOST>:<PORT>
   KAFKA_SSL=true
   KAFKA_SASL_MECHANISM=scram-sha-256
   KAFKA_USERNAME=<AIVEN_USERNAME>
   KAFKA_PASSWORD=<AIVEN_PASSWORD>
   KAFKA_CA_CERT="-----BEGIN CERTIFICATE-----
   ...your Aiven CA certificate...
   -----END CERTIFICATE-----"
   ```

### 3. Valkey / Redis (Distributed Seat Locks)
Valkey holds short-lived distributed locks on selected seats (`SEAT_LOCK_TTL_SECONDS`, default `300` or `120`) so concurrent users cannot book the same seat simultaneously. If Valkey is unreachable, services log a warning and degrade gracefully.

- **Local Docker:** `VALKEY_URL=redis://localhost:6379` (or `redis://valkey:6379` inside Docker Compose) and `VALKEY_TLS=false`.
- **Managed Valkey / Redis (TLS):** Set `VALKEY_URL=rediss://<USER>:<PASSWORD>@<HOST>:<PORT>` and `VALKEY_TLS=true`.

### 4. YbeVault Payment Gateway
YbeVault merchant credentials are stored in `payments_db` and managed from the UI rather than hardcoded in `.env`:

1. Create a merchant account and generate a **Gateway API Key** and **Settlement Account Number** in **YbeVault** (`https://ybevault.hackaybe.com`).
2. Start the platform and log into **Admin Studio** at `http://localhost:3000/dashboard/admin` (using `DEFAULT_ADMIN_EMAIL` / `DEFAULT_ADMIN_PASSWORD` from `backend/.env`).
3. Open the **YbeVault Gateway** configuration panel (backed by `PUT /api/v1/payments/gateway/config`) and enter:
   - **Base URL:** `https://ybevault.hackaybe.com` (default)
   - **API Key:** Your YbeVault Bearer key
   - **Account Number:** Your YbeVault settlement account number
   - **Merchant Name:** e.g. `ShowBook Merchant`
   - **Webhook Secret:** *(optional)* HMAC webhook secret

---

## Environment Variables

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and customize as needed:

| Variable | Default (Local) | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` or `production` |
| `LOG_LEVEL` | `info` | Structured logger level |
| `PORT` | `4000` | API Gateway public port |
| `AUTH_SERVICE_PORT` | `4001` | Auth Service port |
| `EVENT_SERVICE_PORT` | `4002` | Event & Seat-Lock Service port |
| `BOOKING_SERVICE_PORT` | `4003` | Booking Service port |
| `PAYMENT_SERVICE_PORT` | `4004` | Payment Service port |
| `AUTH_SERVICE_URL` | `http://127.0.0.1:4001` | Gateway → Auth internal URL |
| `EVENT_SERVICE_URL` | `http://127.0.0.1:4002` | Gateway / Booking → Event internal URL |
| `BOOKING_SERVICE_URL` | `http://127.0.0.1:4003` | Gateway → Booking internal URL |
| `PAYMENT_SERVICE_URL` | `http://127.0.0.1:4004` | Gateway → Payment internal URL |
| `JWT_SECRET` | *(dev placeholder)* | Signing secret for access tokens (min 32 chars in prod) |
| `JWT_REFRESH_SECRET` | *(dev placeholder)* | Signing secret for refresh tokens (min 32 chars in prod) |
| `INTERNAL_SERVICE_SECRET` | *(dev placeholder)* | Shared secret for internal service calls |
| `DEFAULT_ADMIN_EMAIL` | `admin@showbook.io` | Seeded admin login email |
| `DEFAULT_ADMIN_PASSWORD` | `Admin@1234` | Seeded admin login password |
| `SEAT_LOCK_TTL_SECONDS` | `300` | Seat hold duration in seconds |
| `DB_SSL` | `false` | `true` for Aiven / cloud PostgreSQL |
| `DATABASE_BASE_URL` | `postgresql://postgres:postgres@localhost:5432` | Base Postgres URI (services append `/users_db`, etc.) |
| `KAFKA_BROKERS` | `localhost:9092` | Comma-separated Kafka broker(s) |
| `KAFKA_SSL` | `false` | `true` for Aiven Kafka |
| `KAFKA_SASL_MECHANISM` | `scram-sha-256` | SASL mechanism when auth is enabled |
| `KAFKA_USERNAME` | `""` | Kafka SASL username |
| `KAFKA_PASSWORD` | `""` | Kafka SASL password |
| `KAFKA_CA_CERT` | `""` | PEM CA certificate string for TLS |
| `VALKEY_URL` | `redis://localhost:6379` | Valkey / Redis connection URI |
| `VALKEY_TLS` | `false` | `true` when using `rediss://` |

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```
*(In production, set `NEXT_PUBLIC_API_URL` to your deployed API Gateway URL.)*

---

## Quick Start

### Option A: Full Stack with Docker Compose (Recommended for Local Dev)

1. **Start Backend + PostgreSQL + Valkey + Kafka:**
   ```bash
   cd backend
   cp .env.example .env
   docker compose up --build
   ```
   This starts:
   - `showbook-postgres` (`5432`, auto-initializes `users_db`, `events_db`, `bookings_db`, `payments_db`)
   - `showbook-valkey` (`6379`)
   - `showbook-kafka` (`9092`, Apache Kafka 3.9.0 in KRaft mode)
   - `showbook-backend` (`4000`–`4004`, managed by `start-backend.mjs`)

2. **Start Frontend:**
   ```bash
   cd frontend
   echo "NEXT_PUBLIC_API_URL=http://localhost:4000" > .env.local
   npm install
   npm run dev
   ```
   Open `http://localhost:3000`.

### Option B: Run Backend Locally with Node.js (Cloud / Managed Infra)

If you use Aiven PostgreSQL, Aiven Kafka, and managed Valkey (configured in `backend/.env`):

```bash
cd backend
npm install
npm run build:packages
npm run build -w @college-library/api-gateway
npm run build -w @college-library/auth-service
npm run build -w @college-library/event-service
npm run build -w @college-library/booking-service
npm run build -w @college-library/payment-service
node start-backend.mjs
```

Or run an individual service in watch mode during development:
```bash
cd backend
npm run dev -w @college-library/api-gateway
```

---

## Useful Commands

### Backend (`backend/`)
```bash
npm run build:packages   # Build shared-types, event-schemas, logger, common-utils
npm test                 # Run Vitest suites across workspaces
npm run lint             # Run workspace lint scripts (if present)
```

### Frontend (`frontend/`)
```bash
npm run dev              # Start Next.js dev server (http://localhost:3000)
npm run build            # Create production build (Next.js + TypeScript check)
npm run start            # Serve production build
npm run lint             # Run ESLint
```

### Health Check
Once the backend is running, verify the API Gateway:
```bash
curl http://localhost:4000/health
```

---

## Deployment

- **Backend (Render):**
  - Connect this repository with **Root Directory** set to `backend` and **Runtime** set to `Docker`.
  - Add all required environment variables from `backend/.env.example` (with `NODE_ENV=production`, `DB_SSL=true`, `KAFKA_SSL=true`, Aiven `DATABASE_BASE_URL`, Aiven `KAFKA_*`, `VALKEY_URL`, and strong `JWT_*` / `INTERNAL_SERVICE_SECRET` values).
  - `Dockerfile` builds all packages & services and launches `node start-backend.mjs`.
- **Frontend (Vercel):**
  - Connect this repository with **Root Directory** set to `frontend`.
  - Set `NEXT_PUBLIC_API_URL` to your deployed Render API Gateway URL.
