#!/usr/bin/env bash
set -euo pipefail

BOOTSTRAP="${KAFKA_BROKERS:-localhost:9092}"

TOPICS=(
  "user.registered"
  "book.created"
  "book.updated"
  "book.issued"
  "book.returned"
  "book.reserved"
  "reservation.ready"
  "reservation.expired"
  "fine.generated"
  "payment.completed"
  "notification.requested"
)

for topic in "${TOPICS[@]}"; do
  kafka-topics.sh --bootstrap-server "$BOOTSTRAP" --create --if-not-exists --topic "$topic" --partitions 3 --replication-factor 1
  kafka-topics.sh --bootstrap-server "$BOOTSTRAP" --create --if-not-exists --topic "${topic}.dlq" --partitions 1 --replication-factor 1
done

echo "All Kafka topics and DLQ topics created."
