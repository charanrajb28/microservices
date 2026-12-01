# Database Schema (Aiven PostgreSQL)

Each microservice owns an isolated logical database. No service reads or modifies another service's database.

| Microservice | Logical Database | Core Tables |
|---|---|---|
| User Service | `users_db` | `users`, `user_profiles`, `roles`, `user_roles`, `refresh_tokens`, `audit_logs`, `outbox_events` |
| Book Service | `books_db` | `books`, `authors`, `book_authors`, `categories`, `physical_copies`, `outbox_events` |
| Borrowing Service | `borrowing_db` | `borrowing_policies`, `borrowing_records`, `outbox_events` |
| Reservation Service | `reservations_db` | `reservations`, `outbox_events`, `processed_events` |
| Fine Service | `fines_db` | `fine_policies`, `fines`, `fine_payments`, `outbox_events`, `processed_events` |
| Notification Service | `notifications_db` | `notifications`, `processed_events` |

## Key Integrity Constraints

- `borrowing_records`: Partial unique index `idx_active_copy_borrowing` on `(copy_id) WHERE status IN ('ACTIVE', 'OVERDUE')` prevents duplicate issuance of the same physical copy.
- `reservations`: Partial unique index `idx_unique_active_reservation` on `(user_id, book_id) WHERE status IN ('QUEUED', 'READY')` prevents duplicate active reservations.
- `fines`: `borrowing_id` is `UNIQUE` to guarantee idempotent fine creation.
- `processed_events`: `event_id` is `PRIMARY KEY` for idempotent Kafka consumers.
