import { resolveDatabaseUrl } from '@college-library/common-utils';

export const config = {
  port: Number(process.env.PAYMENT_SERVICE_PORT || process.env.PORT || 4004),
  databaseUrl: resolveDatabaseUrl('PAYMENT_DATABASE_URL', 'payments_db'),
};
