import { resolveDatabaseUrl } from '@college-library/common-utils';

export const config = {
  port: Number(process.env.BOOKING_SERVICE_PORT || process.env.PORT || 4003),
  databaseUrl: resolveDatabaseUrl('BOOKING_DATABASE_URL', 'bookings_db'),
  eventServiceUrl: process.env.EVENT_SERVICE_URL || 'http://127.0.0.1:4002',
};
