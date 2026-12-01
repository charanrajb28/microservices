export const config = {
  port: Number(process.env.NOTIFICATION_SERVICE_PORT || process.env.PORT || 4006),
  databaseUrl:
    process.env.NOTIFICATION_DATABASE_URL ||
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/notifications_db',
  emailFrom: process.env.EMAIL_FROM || 'library@college.edu',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
};
