# Kafka Events (`KAFKA_EVENTS.md`)

All asynchronous events use the standardized envelope defined in `@college-library/event-schemas`:

```json
{
  "eventId": "uuid",
  "eventType": "BOOK_ISSUED",
  "eventVersion": "1.0",
  "timestamp": "2026-12-01T00:00:00.000Z",
  "producer": "borrowing-service",
  "correlationId": "uuid",
  "payload": {}
}
```

## Topics

| Topic | Producer | Consumers | DLQ Topic |
|---|---|---|---|
| `user.registered` | `user-service` | `notification-worker` | `user.registered.dlq` |
| `book.created` | `book-service` | (extensible) | `book.created.dlq` |
| `book.updated` | `book-service` | (extensible) | `book.updated.dlq` |
| `book.issued` | `borrowing-service` | `notification-worker` | `book.issued.dlq` |
| `book.returned` | `borrowing-service` | `reservation-service`, `fine-service`, `notification-worker` | `book.returned.dlq` |
| `book.reserved` | `reservation-service` | (extensible) | `book.reserved.dlq` |
| `reservation.ready` | `reservation-service` | `notification-worker` | `reservation.ready.dlq` |
| `reservation.expired` | `reservation-service` | `notification-worker` | `reservation.expired.dlq` |
| `fine.generated` | `fine-service` | `notification-worker` | `fine.generated.dlq` |
| `payment.completed` | `fine-service` | `notification-worker` | `payment.completed.dlq` |
| `notification.requested` | any service | `notification-worker` | `notification.requested.dlq` |

## Reliability Guarantees

- **Transactional Outbox**: Producers write events into `outbox_events` inside the same PostgreSQL transaction as business state changes; `OutboxRelay` publishes pending events to Kafka with retries.
- **Idempotency**: Consumers record `eventId` in `processed_events` to prevent duplicate side effects.
- **Retries & DLQ**: Failed message handlers retry up to 3 times with backoff before publishing to `<topic>.dlq`.
