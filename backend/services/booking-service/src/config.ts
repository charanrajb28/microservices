export const config = {
  port: Number(process.env.BOOKING_SERVICE_PORT || process.env.PORT || 4003),
  databaseUrl:
    process.env.BOOKING_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/bookings_db',
  eventServiceUrl: process.env.EVENT_SERVICE_URL || 'http://127.0.0.1:4002',
};
