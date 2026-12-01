# Aiven Infrastructure Setup (`AIVEN_SETUP.md`)

## 1. Aiven for PostgreSQL
1. Create an Aiven for PostgreSQL service in the same cloud region as your Render services.
2. Create the 6 logical databases:
   - `users_db`
   - `books_db`
   - `borrowing_db`
   - `reservations_db`
   - `fines_db`
   - `notifications_db`
3. Copy the Service URI and replace the database name for each service's `*_DATABASE_URL` with `?sslmode=require` and `DB_SSL=true`.

## 2. Aiven for Apache Kafka
1. Create an Aiven for Apache Kafka service with SASL/SCRAM or TLS enabled.
2. Create the 11 domain topics (and `.dlq` topics) listed in `KAFKA_EVENTS.md` or run `infrastructure/kafka/topics.sh`.
3. Set `KAFKA_BROKERS`, `KAFKA_SSL=true`, `KAFKA_SASL_MECHANISM=scram-sha-256`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`, and `KAFKA_CA_CERT`.

## 3. Aiven for Valkey
1. Create an Aiven for Valkey service.
2. Copy the `rediss://` connection string into `VALKEY_URL` and set `VALKEY_TLS=true`.
