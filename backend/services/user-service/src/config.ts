export const config = {
  port: Number(process.env.USER_SERVICE_PORT || process.env.PORT || 4001),
  databaseUrl:
    process.env.USER_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/users_db',
  jwtSecret: process.env.JWT_SECRET || 'dev_jwt_secret_change_in_production_min_32_chars',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_production_min_32_chars',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresInDays: Number(process.env.JWT_REFRESH_EXPIRES_DAYS || 7),
  enableMockErpVerification: process.env.ENABLE_MOCK_ERP_VERIFICATION !== 'false',
};
