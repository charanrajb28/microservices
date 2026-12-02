export const config = {
  port: Number(process.env.RESERVATION_SERVICE_PORT || process.env.PORT || 4004),
  databaseUrl:
    process.env.RESERVATION_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/reservations_db',
  bookServiceUrl: process.env.BOOK_SERVICE_URL || 'http://localhost:4002',
  holdHours: Number(process.env.RESERVATION_HOLD_HOURS || 48),
};
