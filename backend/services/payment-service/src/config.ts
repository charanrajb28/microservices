export const config = {
  port: Number(process.env.PAYMENT_SERVICE_PORT || process.env.PORT || 4004),
  databaseUrl:
    process.env.PAYMENT_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/payments_db',
};
