export const config = {
  port: Number(process.env.BOOK_SERVICE_PORT || process.env.PORT || 4002),
  databaseUrl:
    process.env.BOOK_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/books_db',
};
