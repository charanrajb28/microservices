import crypto from 'crypto';
import { Pool } from 'pg';
import {
  createDomainEvent,
  insertOutboxEvent,
  ValidationError,
  withTransaction,
} from '@college-library/common-utils';
import {
  BookingCreatedPayload,
  KAFKA_TOPICS,
  PaymentResultPayload,
} from '@college-library/event-schemas';
import { PaymentStatus } from '@college-library/shared-types';

export class PaymentService {
  constructor(private readonly pool: Pool) {}

  async processBookingPayment(
    payload: BookingCreatedPayload,
    correlationId?: string
  ): Promise<void> {
    await withTransaction(this.pool, async (client) => {
      const existing = await client.query<{ id: string }>(
        'SELECT id FROM payments WHERE booking_id = $1',
        [payload.bookingId]
      );
      if (existing.rows.length > 0) return;

      const shouldFail = payload.simulateOutcome === 'FAIL';
      const status = shouldFail ? PaymentStatus.FAILED : PaymentStatus.SUCCEEDED;
      const transactionRef = shouldFail ? null : `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const failureReason = shouldFail ? 'Simulated payment gateway decline' : null;

      const res = await client.query<{ id: string }>(
        `INSERT INTO payments (booking_id, user_id, show_id, amount, currency, status, transaction_ref, failure_reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          payload.bookingId,
          payload.userId,
          payload.showId,
          payload.amount,
          payload.currency,
          status,
          transactionRef,
          failureReason,
        ]
      );
      const paymentId = res.rows[0].id;

      const topic = shouldFail ? KAFKA_TOPICS.PAYMENT_FAILED : KAFKA_TOPICS.PAYMENT_SUCCEEDED;
      const event = createDomainEvent<PaymentResultPayload>(
        topic,
        'payment-service',
        {
          paymentId,
          bookingId: payload.bookingId,
          userId: payload.userId,
          showId: payload.showId,
          seatIds: payload.seatIds,
          amount: payload.amount,
          currency: payload.currency,
          reason: failureReason || undefined,
        },
        correlationId
      );

      await insertOutboxEvent(client, topic, event, payload.bookingId);
    });
  }

  async getMyPayments(userId: string, limit = 25) {
    const res = await this.pool.query(
      `SELECT id, booking_id AS "bookingId", user_id AS "userId", show_id AS "showId",
              amount::float8 AS amount, currency, status, transaction_ref AS "transactionRef",
              failure_reason AS "failureReason", created_at AS "createdAt"
       FROM payments
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return res.rows;
  }

  async listAllPayments(limit = 50) {
    const res = await this.pool.query(
      `SELECT id, booking_id AS "bookingId", user_id AS "userId", show_id AS "showId",
              amount::float8 AS amount, currency, status, transaction_ref AS "transactionRef",
              failure_reason AS "failureReason", created_at AS "createdAt"
       FROM payments
       ORDER BY created_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.rows;
  }

  async getStats() {
    const res = await this.pool.query<{
      total: string;
      succeeded: string;
      failed: string;
      volume: string;
    }>(
      `SELECT COUNT(*)::text AS total,
              COUNT(*) FILTER (WHERE status = 'SUCCEEDED')::text AS succeeded,
              COUNT(*) FILTER (WHERE status = 'FAILED')::text AS failed,
              COALESCE(SUM(amount) FILTER (WHERE status = 'SUCCEEDED'), 0)::text AS volume
       FROM payments`
    );
    const r = res.rows[0];
    return {
      totalPayments: Number(r?.total || 0),
      succeededPayments: Number(r?.succeeded || 0),
      failedPayments: Number(r?.failed || 0),
      totalVolume: Number(r?.volume || 0),
    };
  }

  private maskKey(key: string): string {
    if (key.length <= 8) return '••••••••';
    return `${key.slice(0, 6)}••••••${key.slice(-4)}`;
  }

  private async getActiveGatewayRow() {
    const res = await this.pool.query<{
      id: string;
      provider: string;
      base_url: string;
      api_key: string;
      account_number: string;
      merchant_name: string;
      webhook_secret: string | null;
      is_active: boolean;
      updated_at: string;
    }>(
      `SELECT id, provider, base_url, api_key, account_number, merchant_name, webhook_secret, is_active, updated_at
       FROM gateway_configs
       WHERE provider = 'YBEVAULT' AND is_active = TRUE
       LIMIT 1`
    );
    return res.rows[0] || null;
  }

  async getGatewayStatus() {
    const row = await this.getActiveGatewayRow();
    if (!row) {
      return {
        connected: false,
        provider: 'YBEVAULT',
        baseUrl: 'https://ybevault.hackaybe.com',
        merchantName: null,
        accountNumber: null,
      };
    }
    return {
      connected: true,
      provider: row.provider,
      baseUrl: row.base_url,
      merchantName: row.merchant_name,
      accountNumber: row.account_number,
    };
  }

  async getGatewayConfigForAdmin() {
    const row = await this.getActiveGatewayRow();
    if (!row) {
      return {
        connected: false,
        provider: 'YBEVAULT',
        baseUrl: 'https://ybevault.hackaybe.com',
        accountNumber: '',
        merchantName: 'ShowBook Merchant',
        maskedKey: null,
        hasWebhookSecret: false,
        liveProfile: null,
      };
    }

    let liveProfile: Record<string, unknown> | null = null;
    try {
      const meRes = await fetch(`${row.base_url.replace(/\/+$/, '')}/api/v1/gateway/me`, {
        headers: { Authorization: `Bearer ${row.api_key}` },
      });
      if (meRes.ok) {
        liveProfile = (await meRes.json()) as Record<string, unknown>;
      }
    } catch {
      liveProfile = null;
    }

    return {
      connected: true,
      provider: row.provider,
      baseUrl: row.base_url,
      accountNumber: row.account_number,
      merchantName: row.merchant_name,
      maskedKey: this.maskKey(row.api_key),
      hasWebhookSecret: Boolean(row.webhook_secret),
      updatedAt: row.updated_at,
      liveProfile,
    };
  }

  async saveGatewayConfig(input: {
    baseUrl?: string;
    apiKey: string;
    accountNumber: string;
    merchantName?: string;
    webhookSecret?: string;
  }) {
    const baseUrl = (input.baseUrl || 'https://ybevault.hackaybe.com').trim().replace(/\/+$/, '');
    const apiKey = input.apiKey.trim();
    const accountNumber = input.accountNumber.trim();
    const merchantName = (input.merchantName || 'ShowBook Merchant').trim();
    const webhookSecret = input.webhookSecret?.trim() || null;

    if (!apiKey || !accountNumber) {
      throw new ValidationError('Gateway API key and Account Number are required');
    }

    const verifyRes = await fetch(`${baseUrl}/api/v1/gateway/me`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (verifyRes.status === 401 || verifyRes.status === 403) {
      throw new ValidationError('YbeVault rejected this Gateway API Key (Unauthorized)');
    }
    if (!verifyRes.ok) {
      throw new ValidationError(`Failed to verify YbeVault key (${verifyRes.status})`);
    }
    const meData = (await verifyRes.json().catch(() => ({}))) as {
      api_key?: { default_settlement_account_number?: string };
    };

    // Verify that the provided accountNumber actually exists and belongs to this YbeVault user
    const accountsRes = await fetch(`${baseUrl}/api/v1/gateway/accounts`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!accountsRes.ok) {
      throw new ValidationError(`Failed to verify YbeVault accounts (${accountsRes.status})`);
    }
    const accountsData = (await accountsRes.json().catch(() => ({}))) as {
      accounts?: Array<{ accountNumber: string; status?: string }>;
    };
    const accounts = accountsData.accounts || [];
    const defaultSettlement = meData.api_key?.default_settlement_account_number;
    const matchesAccount =
      accounts.some(
        (acc) =>
          acc.accountNumber === accountNumber &&
          (!acc.status || acc.status.toLowerCase() === 'active')
      ) || defaultSettlement === accountNumber;

    if (!matchesAccount) {
      const available = accounts.map((a) => a.accountNumber).join(', ') || defaultSettlement || 'none';
      throw new ValidationError(
        `Account number "${accountNumber}" is invalid or does not belong to this YbeVault API key. Available account(s): ${available}`
      );
    }

    await this.pool.query(
      `INSERT INTO gateway_configs (provider, base_url, api_key, account_number, merchant_name, webhook_secret, is_active, updated_at)
       VALUES ('YBEVAULT', $1, $2, $3, $4, $5, TRUE, NOW())
       ON CONFLICT (provider)
       DO UPDATE SET base_url = EXCLUDED.base_url,
                     api_key = EXCLUDED.api_key,
                     account_number = EXCLUDED.account_number,
                     merchant_name = EXCLUDED.merchant_name,
                     webhook_secret = COALESCE(EXCLUDED.webhook_secret, gateway_configs.webhook_secret),
                     is_active = TRUE,
                     updated_at = NOW()`,
      [baseUrl, apiKey, accountNumber, merchantName, webhookSecret]
    );

    return this.getGatewayConfigForAdmin();
  }

  async disconnectGateway() {
    await this.pool.query(`DELETE FROM gateway_configs WHERE provider = 'YBEVAULT'`);
    return { connected: false };
  }

  async createYbeVaultIntent(input: { amount: number; description: string }) {
    const cfg = await this.getActiveGatewayRow();
    if (!cfg) {
      throw new ValidationError('Admin has not connected a YbeVault payment gateway account yet');
    }

    const baseUrl = cfg.base_url.replace(/\/+$/, '');
    const amountCents = Math.max(100, Math.round(input.amount * 100));

    const res = await fetch(`${baseUrl}/api/v1/gateway/payment-intents`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.api_key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amountCents,
        description: input.description,
        settlementAccountNumber: cfg.account_number,
        settlement_account_number: cfg.account_number,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new ValidationError(
        String(data.message || data.error || `YbeVault intent creation failed (${res.status})`)
      );
    }

    const intentId = String(data.id || '');
    const hostedPath = String(data.hosted_checkout_url || `/checkout/${intentId}`);
    const hostedCheckoutUrl = hostedPath.startsWith('http')
      ? hostedPath
      : `${baseUrl}${hostedPath.startsWith('/') ? '' : '/'}${hostedPath}`;

    return {
      intentId,
      amountCents: Number(data.amount_cents ?? amountCents),
      amount: input.amount,
      currency: String(data.currency || 'YBE'),
      status: String(data.status || 'pending'),
      hostedCheckoutUrl,
      merchantName: cfg.merchant_name,
      accountNumber: cfg.account_number,
      baseUrl,
    };
  }

  async handleYbeVaultWebhook(
    body: Record<string, unknown>,
    signatureHeader?: string
  ) {
    const cfg = await this.getActiveGatewayRow();
    if (cfg?.webhook_secret) {
      if (!signatureHeader) {
        throw new ValidationError('Missing YbeVault webhook signature header');
      }
      const rawSig = signatureHeader.replace(/^v1=|^sha256=/i, '').trim();
      const expected = crypto
        .createHmac('sha256', cfg.webhook_secret)
        .update(JSON.stringify(body || {}))
        .digest('hex');

      const sigBuf = Buffer.from(rawSig, 'utf8');
      const expBuf = Buffer.from(expected, 'utf8');
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        throw new ValidationError('Invalid YbeVault webhook signature');
      }
    }

    const nested = ((body?.data as Record<string, unknown>) ||
      (body?.payment_intent as Record<string, unknown>) ||
      (body?.intent as Record<string, unknown>) ||
      {}) as Record<string, unknown>;

    const intentId = String(
      body?.intentId ||
        body?.payment_intent_id ||
        body?.id ||
        nested?.id ||
        nested?.intentId ||
        ''
    ).trim();

    if (!intentId) {
      return { received: true, ignored: true };
    }

    const eventType = String(body?.type || body?.event || '').toLowerCase();
    const rawStatus =
      body?.status ??
      nested?.status ??
      (eventType.includes('succeed') || eventType.includes('paid')
        ? 'succeeded'
        : eventType.includes('fail')
        ? 'failed'
        : 'pending');
    const status = String(rawStatus).toLowerCase();

    await this.pool.query(
      `INSERT INTO checkout_webhooks (intent_id, status, payload, received_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (intent_id)
       DO UPDATE SET status = EXCLUDED.status,
                     payload = EXCLUDED.payload,
                     received_at = NOW()`,
      [intentId, status, JSON.stringify(body || {})]
    );

    return { received: true, intentId, status };
  }

  async verifyYbeVaultIntent(intentId: string) {
    // 1. Check webhook cache first for instant confirmation
    const webhookRes = await this.pool.query<{ status: string }>(
      'SELECT status FROM checkout_webhooks WHERE intent_id = $1 LIMIT 1',
      [intentId]
    );
    if (webhookRes.rows.length > 0) {
      const whStatus = webhookRes.rows[0].status.toLowerCase();
      if (whStatus === 'succeeded' || whStatus === 'paid' || whStatus === 'completed') {
        return {
          intentId,
          status: whStatus,
          paid: true,
          amountCents: 0,
          currency: 'YBE',
          source: 'webhook',
        };
      }
    }

    const cfg = await this.getActiveGatewayRow();
    if (!cfg) {
      throw new ValidationError('Payment gateway is not connected');
    }
    const baseUrl = cfg.base_url.replace(/\/+$/, '');
    const res = await fetch(`${baseUrl}/api/v1/gateway/payment-intents/${encodeURIComponent(intentId)}`, {
      headers: { Authorization: `Bearer ${cfg.api_key}` },
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new ValidationError(
        String(data.message || data.error || `Failed to verify payment intent (${res.status})`)
      );
    }

    const nested = (data.payment_intent || data.intent || {}) as Record<string, unknown>;
    const rawStatus = data.status ?? nested.status ?? '';
    const status = String(rawStatus).toLowerCase();
    const paid = status === 'succeeded' || status === 'paid' || status === 'completed';

    return {
      intentId,
      status,
      paid,
      amountCents: Number(
        data.amount_cents ?? data.amountCents ?? nested.amount_cents ?? nested.amountCents ?? 0
      ),
      currency: String(data.currency || nested.currency || 'YBE'),
      source: 'api',
    };
  }
}
