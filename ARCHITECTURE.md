# System Architecture

## Overview

The platform follows a strict **database-per-service** microservices architecture:

- **Vercel (Next.js App Router)**: Hosts the Student/Faculty, Librarian, and Admin dashboards. Communicates exclusively with the public **API Gateway**.
- **Render Web Service (`api-gateway`)**: Single public backend entry point. Handles CORS, Helmet security headers, Valkey-backed rate limiting, JWT verification, role-based access control, correlation ID propagation (`x-correlation-id`), and reverse proxying to private microservices.
- **Render Private Services**: `user-service`, `book-service`, `borrowing-service`, `reservation-service`, `fine-service`, and `notification-service` (HTTP read API). These communicate over Render's private network.
- **Render Background Worker (`notification-worker`)**: Continuously consumes Kafka events to dispatch in-app and email notifications with automatic retries and Dead Letter Queues.

## Communication Patterns

- **Synchronous (REST)**: Used for immediate user-facing queries and validations (e.g., API Gateway -> Book Service search, Borrowing Service -> User Service eligibility check, Borrowing Service -> Book Service copy status update). Protected by timeouts and circuit breakers in `ServiceHttpClient`.
- **Asynchronous (Aiven Apache Kafka)**: Used for domain events via the **Transactional Outbox Pattern** (`outbox_events` table + `OutboxRelay`). Consumers use `processed_events` for idempotency and publish failed messages to `<topic>.dlq`.
- **Caching & Locking (Aiven Valkey)**: Used for API rate limiting, book/user metadata caching with invalidation on writes, dashboard statistics caching, and atomic distributed locks (`SET NX EX`) during book issuance and reservation.
