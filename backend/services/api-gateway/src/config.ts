import { normalizeServiceUrl } from '@college-library/common-utils';

export const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'dev_jwt_secret_change_in_production_min_32_chars',
  internalServiceSecret:
    process.env.INTERNAL_SERVICE_SECRET || 'dev_internal_service_secret_change_in_production',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120),
  services: {
    auth: normalizeServiceUrl(process.env.AUTH_SERVICE_URL || 'http://127.0.0.1:4001'),
    event: normalizeServiceUrl(process.env.EVENT_SERVICE_URL || 'http://127.0.0.1:4002'),
    booking: normalizeServiceUrl(process.env.BOOKING_SERVICE_URL || 'http://127.0.0.1:4003'),
    payment: normalizeServiceUrl(process.env.PAYMENT_SERVICE_URL || 'http://127.0.0.1:4004'),
  },
};
