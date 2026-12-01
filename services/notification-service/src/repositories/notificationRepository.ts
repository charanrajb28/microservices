import { Pool } from 'pg';
import { NotificationChannel, NotificationStatus } from '@college-library/shared-types';

export interface NotificationDto {
  id: string;
  userId: string;
  recipientEmail: string | null;
  title: string;
  message: string;
  type: string;
  channel: NotificationChannel;
  status: NotificationStatus;
  isRead: boolean;
  retryCount: number;
  sentAt: Date | null;
  createdAt: Date;
}

export class NotificationRepository {
  constructor(private readonly pool: Pool) {}

  async create(input: {
    userId: string;
    recipientEmail?: string;
    title: string;
    message: string;
    type: string;
    channel: NotificationChannel;
    status: NotificationStatus;
    metadata?: Record<string, unknown>;
  }): Promise<NotificationDto> {
    const { rows } = await this.pool.query(
      `INSERT INTO notifications (
         user_id, recipient_email, title, message, type, channel, status, metadata,
         sent_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CASE WHEN $7 = 'SENT' THEN NOW() ELSE NULL END)
       RETURNING *`,
      [
        input.userId,
        input.recipientEmail || null,
        input.title,
        input.message,
        input.type,
        input.channel,
        input.status,
        JSON.stringify(input.metadata || {}),
      ]
    );
    return this.mapRow(rows[0]);
  }

  async updateDeliveryStatus(
    id: string,
    status: NotificationStatus,
    errorMessage?: string
  ): Promise<void> {
    await this.pool.query(
      `UPDATE notifications
       SET status = $2,
           last_error = $3,
           retry_count = CASE WHEN $2 = 'FAILED' THEN retry_count + 1 ELSE retry_count END,
           sent_at = CASE WHEN $2 = 'SENT' THEN NOW() ELSE sent_at END,
           updated_at = NOW()
       WHERE id = $1`,
      [id, status, errorMessage || null]
    );
  }

  async findRetryableEmails(): Promise<NotificationDto[]> {
    const { rows } = await this.pool.query(
      `SELECT * FROM notifications
       WHERE channel = 'EMAIL' AND status IN ('PENDING', 'FAILED') AND retry_count < 5
       ORDER BY created_at ASC
       LIMIT 25`
    );
    return rows.map((r) => this.mapRow(r));
  }

  async listByUser(userId: string, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const countRes = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM notifications WHERE user_id = $1 AND channel = 'IN_APP'`,
      [userId]
    );
    const { rows } = await this.pool.query(
      `SELECT * FROM notifications
       WHERE user_id = $1 AND channel = 'IN_APP'
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    return {
      notifications: rows.map((r) => this.mapRow(r)),
      total: Number(countRes.rows[0]?.count || 0),
    };
  }

  async markAsRead(id: string, userId: string): Promise<NotificationDto | null> {
    const { rows } = await this.pool.query(
      `UPDATE notifications
       SET is_read = TRUE, updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, userId]
    );
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  private mapRow(row: Record<string, unknown>): NotificationDto {
    return {
      id: row.id as string,
      userId: row.user_id as string,
      recipientEmail: (row.recipient_email as string) || null,
      title: row.title as string,
      message: row.message as string,
      type: row.type as string,
      channel: row.channel as NotificationChannel,
      status: row.status as NotificationStatus,
      isRead: Boolean(row.is_read),
      retryCount: Number(row.retry_count),
      sentAt: (row.sent_at as Date) || null,
      createdAt: row.created_at as Date,
    };
  }
}
