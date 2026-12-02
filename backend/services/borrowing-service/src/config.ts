export const config = {
  port: Number(process.env.BORROWING_SERVICE_PORT || process.env.PORT || 4003),
  databaseUrl:
    process.env.BORROWING_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/borrowing_db',
  userServiceUrl: process.env.USER_SERVICE_URL || 'http://localhost:4001',
  bookServiceUrl: process.env.BOOK_SERVICE_URL || 'http://localhost:4002',
  fineServiceUrl: process.env.FINE_SERVICE_URL || 'http://localhost:4005',
};
