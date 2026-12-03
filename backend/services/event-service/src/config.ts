export const config = {
  port: Number(process.env.EVENT_SERVICE_PORT || process.env.PORT || 4002),
  databaseUrl:
    process.env.EVENT_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/events_db',
  seatLockTtlSeconds: Number(process.env.SEAT_LOCK_TTL_SECONDS || 300),
};
