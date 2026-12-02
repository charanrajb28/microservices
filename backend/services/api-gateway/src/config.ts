import { normalizeServiceUrl } from '@college-library/common-utils';

export const config = {
  port: Number(process.env.PORT || 4000),
  corsOrigin: process.env.CORS_ORIGIN || process.env.FRONTEND_URL || 'http://localhost:3000',
  jwtSecret: process.env.JWT_SECRET || 'dev_jwt_secret_change_in_production_min_32_chars',
  internalServiceSecret: process.env.INTERNAL_SERVICE_SECRET || 'dev_internal_service_secret_change_in_production',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120),
  services: {
    user: normalizeServiceUrl(process.env.USER_SERVICE_URL || 'http://localhost:4001'),
    book: normalizeServiceUrl(process.env.BOOK_SERVICE_URL || 'http://localhost:4002'),
    borrowing: normalizeServiceUrl(process.env.BORROWING_SERVICE_URL || 'http://localhost:4003'),
    reservation: normalizeServiceUrl(process.env.RESERVATION_SERVICE_URL || 'http://localhost:4004'),
    fine: normalizeServiceUrl(process.env.FINE_SERVICE_URL || 'http://localhost:4005'),
  },
};
