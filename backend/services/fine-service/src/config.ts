export const config = {
  port: Number(process.env.FINE_SERVICE_PORT || process.env.PORT || 4005),
  databaseUrl:
    process.env.FINE_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/fines_db',
};
