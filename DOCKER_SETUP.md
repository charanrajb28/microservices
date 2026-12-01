# Docker Setup (`DOCKER_SETUP.md`)

Every backend service and the Next.js frontend has its own multi-stage `Dockerfile` running as the non-root `node` user on `node:22-alpine`.

## Local Development with Docker Compose

Start all services plus local PostgreSQL, Kafka, and Valkey:

```bash
docker compose up --build
```

- `postgres` initializes all 6 logical databases (`users_db`, `books_db`, `borrowing_db`, `reservations_db`, `fines_db`, `notifications_db`) via `infrastructure/postgres/init-databases.sql`.
- `valkey` runs on port `6379`.
- `kafka` runs on port `9092`.

## Using Aiven Instead of Local Infrastructure

To point the Dockerized services at Aiven-managed PostgreSQL, Kafka, and Valkey, set the connection variables in `.env` and start only the application containers:

```bash
docker compose up --build api-gateway user-service book-service borrowing-service reservation-service fine-service notification-service notification-worker
```
