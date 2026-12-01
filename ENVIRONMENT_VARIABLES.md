# Environment Variables (`ENVIRONMENT_VARIABLES.md`)

See `.env.example` for the complete template.

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Public URL of `api-gateway` (used by Next.js frontend) |
| `CORS_ORIGIN` | Allowed frontend origin (e.g. Vercel URL) |
| `JWT_SECRET` | Secret for signing JWT access tokens |
| `JWT_REFRESH_SECRET` | Secret for signing JWT refresh tokens |
| `INTERNAL_SERVICE_SECRET` | Shared secret for internal service headers |
| `DB_SSL` | Set `true` for Aiven PostgreSQL SSL |
| `USER_DATABASE_URL` | PostgreSQL connection URI for `users_db` |
| `BOOK_DATABASE_URL` | PostgreSQL connection URI for `books_db` |
| `BORROWING_DATABASE_URL` | PostgreSQL connection URI for `borrowing_db` |
| `RESERVATION_DATABASE_URL` | PostgreSQL connection URI for `reservations_db` |
| `FINE_DATABASE_URL` | PostgreSQL connection URI for `fines_db` |
| `NOTIFICATION_DATABASE_URL` | PostgreSQL connection URI for `notifications_db` |
| `KAFKA_BROKERS` | Comma-separated Kafka broker host:port list |
| `KAFKA_SSL` | Set `true` for Aiven Kafka TLS |
| `KAFKA_SASL_MECHANISM` | `scram-sha-256`, `scram-sha-512`, or `plain` |
| `KAFKA_USERNAME` / `KAFKA_PASSWORD` | Aiven Kafka SASL credentials |
| `KAFKA_CA_CERT` | Aiven Kafka CA certificate (PEM) |
| `VALKEY_URL` | Valkey connection URI (`redis://` or `rediss://`) |
| `VALKEY_TLS` | Set `true` for Aiven Valkey TLS |
| `USER_SERVICE_URL`, `BOOK_SERVICE_URL`, etc. | Private networking URLs for internal service calls |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Email delivery configuration for `notification-worker` |
