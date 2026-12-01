# College Library Management Platform

A distributed, production-ready College Library Management Platform built with a **microservices architecture**, **Next.js (App Router)** frontend, **Aiven-managed infrastructure** (PostgreSQL, Apache Kafka, Valkey), **Docker**, **Render** backend deployment, and **Vercel** frontend hosting.

## Services

| Service | Type | Port | Database |
|---|---|---|---|
| `api-gateway` | Public Web Service | 4000 | — |
| `user-service` | Private Service | 4001 | `users_db` |
| `book-service` | Private Service | 4002 | `books_db` |
| `borrowing-service` | Private Service | 4003 | `borrowing_db` |
| `reservation-service` | Private Service | 4004 | `reservations_db` |
| `fine-service` | Private Service | 4005 | `fines_db` |
| `notification-service` | Private Service + Background Worker | 4006 | `notifications_db` |
| `frontend` | Next.js App Router (Vercel) | 3000 | — |

## Quick Start (Local Docker)

```bash
cp .env.example .env
docker compose up --build
```

## Documentation Index

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- [KAFKA_EVENTS.md](./KAFKA_EVENTS.md)
- [DOCKER_SETUP.md](./DOCKER_SETUP.md)
- [RENDER_DEPLOYMENT.md](./RENDER_DEPLOYMENT.md)
- [AIVEN_SETUP.md](./AIVEN_SETUP.md)
- [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md)
- [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md)
