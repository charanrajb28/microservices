import nodemailer, { Transporter } from 'nodemailer';
import { StructuredLogger } from '@college-library/logger';
import { config } from '../config';

export class EmailSender {
  private transporter: Transporter | null = null;

  constructor(private readonly logger: StructuredLogger) {
    if (config.smtpHost && config.smtpUser && config.smtpPass) {
      this.transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpPort === 465,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPass,
        },
      });
    }
  }

  async sendEmail(to: string, subject: string, text: string): Promise<void> {
    if (!this.transporter) {
      this.logger.info('Simulated email delivery (SMTP not configured)', {
        to,
        from: config.emailFrom,
        subject,
      });
      return;
    }

    await this.transporter.sendMail({
      from: config.emailFrom,
      to,
      subject,
      text,
    });
  }
}
