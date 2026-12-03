import { resolveDatabaseUrl } from '@college-library/common-utils';

export const config = {
  port: Number(process.env.EVENT_SERVICE_PORT || process.env.PORT || 4002),
  databaseUrl: resolveDatabaseUrl('EVENT_DATABASE_URL', 'events_db'),
  seatLockTtlSeconds: Number(process.env.SEAT_LOCK_TTL_SECONDS || 300),
};
