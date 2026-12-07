import crypto from 'crypto';
import { Kafka, KafkaConfig, Producer, Consumer, SASLOptions, logLevel } from 'kafkajs';
import { Pool, PoolClient } from 'pg';
import { StructuredLogger } from '@college-library/logger';
import { DLQ_SUFFIX, DomainEvent } from '@college-library/event-schemas';

export function createDomainEvent<TPayload>(
  eventType: string,
  producer: string,
  payload: TPayload,
  correlationId?: string,
  eventVersion = '1.0'
): DomainEvent<TPayload> {
  return {
    eventId: crypto.randomUUID(),
    eventType,
    eventVersion,
    timestamp: new Date().toISOString(),
    producer,
    correlationId: correlationId || crypto.randomUUID(),
    payload,
  };
}

export function createKafkaClient(clientId: string, logger: StructuredLogger): Kafka {
  const brokersEnv = process.env.KAFKA_BROKERS || 'localhost:9092';
  const brokers = brokersEnv.split(',').map((b) => b.trim()).filter(Boolean);
  const useSsl = process.env.KAFKA_SSL === 'true';
  const username = process.env.KAFKA_USERNAME;
  const password = process.env.KAFKA_PASSWORD;
  const mechanism = (process.env.KAFKA_SASL_MECHANISM || 'scram-sha-256') as
    | 'plain'
    | 'scram-sha-256'
    | 'scram-sha-512';
  const rawCaCert = process.env.KAFKA_CA_CERT;
  const caCert = rawCaCert
    ? rawCaCert.trim().replace(/^['"]+|['"]+$/g, '').replace(/\\n/g, '\n').trim()
    : undefined;

  let sasl: SASLOptions | undefined;
  if (username && password) {
    sasl = {
      mechanism,
      username,
      password,
    } as SASLOptions;
  }

  const config: KafkaConfig = {
    clientId,
    brokers,
    logLevel: logLevel.WARN,
    ssl: useSsl
      ? caCert
        ? { ca: [caCert], rejectUnauthorized: true }
        : { rejectUnauthorized: false }
      : undefined,
    sasl,
    retry: {
      initialRetryTime: 300,
      retries: 8,
    },
  };

  logger.info('Initialized Kafka client', { clientId, brokers, useSsl, hasSasl: Boolean(sasl) });
  return new Kafka(config);
}

export class KafkaProducerWrapper {
  private producer: Producer;
  private connected = false;
  private readonly logger: StructuredLogger;

  constructor(kafka: Kafka, logger: StructuredLogger) {
    this.producer = kafka.producer({
      allowAutoTopicCreation: true,
      idempotent: true,
    });
    this.logger = logger;
  }

  async connect(): Promise<void> {
    if (this.connected) return;
    try {
      await this.producer.connect();
      this.connected = true;
      this.logger.info('Kafka producer connected');
    } catch (err) {
      this.logger.warn('Kafka producer connect failed (will retry via outbox)', {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return;
    try {
      await this.producer.disconnect();
      this.connected = false;
    } catch (err) {
      this.logger.warn('Kafka producer disconnect error', {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  async publish<TPayload>(
    topic: string,
    event: DomainEvent<TPayload>,
    key?: string
  ): Promise<void> {
    if (!this.connected) {
      await this.producer.connect();
      this.connected = true;
    }

    await this.producer.send({
      topic,
      messages: [
        {
          key: key || event.eventId,
          value: JSON.stringify(event),
          headers: {
            'x-correlation-id': event.correlationId,
            'x-event-type': event.eventType,
            'x-event-version': event.eventVersion,
          },
        },
      ],
    });
  }
}

export async function insertOutboxEvent<TPayload>(
  client: PoolClient,
  topic: string,
  event: DomainEvent<TPayload>,
  aggregateKey?: string
): Promise<void> {
  await client.query(
    `INSERT INTO outbox_events (id, topic, event_type, aggregate_key, payload, correlation_id, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'PENDING')`,
    [
      event.eventId,
      topic,
      event.eventType,
      aggregateKey || event.eventId,
      JSON.stringify(event),
      event.correlationId,
    ]
  );
}

export class OutboxRelay {
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;
  private readonly pool: Pool;
  private readonly producer: KafkaProducerWrapper;
  private readonly logger: StructuredLogger;
  private readonly intervalMs: number;

  constructor(
    pool: Pool,
    producer: KafkaProducerWrapper,
    logger: StructuredLogger,
    intervalMs = 3000
  ) {
    this.pool = pool;
    this.producer = producer;
    this.logger = logger;
    this.intervalMs = intervalMs;
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.flushPending();
    }, this.intervalMs);
    this.logger.info('OutboxRelay started', { intervalMs: this.intervalMs });
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async flushPending(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;
    try {
      const { rows } = await this.pool.query<{
        id: string;
        topic: string;
        aggregate_key: string;
        payload: DomainEvent;
        retry_count: number;
      }>(
        `SELECT id, topic, aggregate_key, payload, retry_count
         FROM outbox_events
         WHERE status IN ('PENDING', 'FAILED')
           AND retry_count < 10
         ORDER BY created_at ASC
         LIMIT 25`
      );

      for (const row of rows) {
        try {
          await this.producer.publish(row.topic, row.payload, row.aggregate_key);
          await this.pool.query(
            `UPDATE outbox_events
             SET status = 'PUBLISHED', published_at = NOW(), last_error = NULL
             WHERE id = $1`,
            [row.id]
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          await this.pool.query(
            `UPDATE outbox_events
             SET status = 'FAILED', retry_count = retry_count + 1, last_error = $2
             WHERE id = $1`,
            [row.id, message]
          );
          this.logger.warn('Outbox publish failed; will retry', {
            eventId: row.id,
            topic: row.topic,
            retryCount: row.retry_count + 1,
            errorMessage: message,
          });
        }
      }
    } catch (err) {
      this.logger.error('OutboxRelay cycle error', {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    } finally {
      this.isProcessing = false;
    }
  }
}

export interface ConsumerHandlerOptions {
  groupId: string;
  topics: string[];
  maxRetries?: number;
  pool?: Pool;
  dlqProducer?: KafkaProducerWrapper;
  onEvent: (topic: string, event: DomainEvent<unknown>) => Promise<void>;
}

export class KafkaConsumerWrapper {
  private readonly kafka: Kafka;
  private consumer: Consumer;
  private connected = false;
  private readonly logger: StructuredLogger;
  private readonly options: ConsumerHandlerOptions;

  constructor(kafka: Kafka, logger: StructuredLogger, options: ConsumerHandlerOptions) {
    this.kafka = kafka;
    this.consumer = kafka.consumer({ groupId: options.groupId });
    this.logger = logger;
    this.options = options;
  }

  private async ensureTopicsExist(): Promise<void> {
    const admin = this.kafka.admin();
    try {
      await admin.connect();
      await admin.createTopics({
        waitForLeaders: true,
        topics: this.options.topics.map((topic) => ({
          topic,
          numPartitions: 1,
        })),
      });
    } catch (err) {
      this.logger.warn('Kafka admin.createTopics skipped/warn', {
        topics: this.options.topics,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    } finally {
      await admin.disconnect().catch(() => {});
    }
  }

  async start(): Promise<void> {
    await this.ensureTopicsExist();
    await this.consumer.connect();
    this.connected = true;

    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        for (const topic of this.options.topics) {
          await this.consumer.subscribe({ topic, fromBeginning: false });
        }
        break;
      } catch (err) {
        if (attempt === maxAttempts) throw err;
        this.logger.warn('Kafka subscribe retry (waiting for topic leader)', {
          attempt,
          errorMessage: err instanceof Error ? err.message : String(err),
        });
        await new Promise((r) => setTimeout(r, 2500));
      }
    }

    await this.consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        if (!message.value) return;
        const raw = message.value.toString('utf-8');
        let event: DomainEvent<unknown>;
        try {
          event = JSON.parse(raw) as DomainEvent<unknown>;
        } catch (err) {
          this.logger.error('Malformed Kafka message JSON', {
            topic,
            partition,
            offset: message.offset,
          });
          return;
        }

        // Idempotency check if pool is provided
        if (this.options.pool) {
          const exists = await this.options.pool.query(
            `SELECT 1 FROM processed_events WHERE event_id = $1`,
            [event.eventId]
          );
          if (exists.rowCount && exists.rowCount > 0) {
            this.logger.debug('Skipping duplicate event', {
              eventId: event.eventId,
              topic,
              correlationId: event.correlationId,
            });
            return;
          }
        }

        const maxRetries = this.options.maxRetries ?? 3;
        let lastErr: Error | null = null;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          try {
            await this.options.onEvent(topic, event);
            if (this.options.pool) {
              await this.options.pool.query(
                `INSERT INTO processed_events (event_id, topic, processed_at)
                 VALUES ($1, $2, NOW())
                 ON CONFLICT (event_id) DO NOTHING`,
                [event.eventId, topic]
              );
            }
            return;
          } catch (err) {
            lastErr = err instanceof Error ? err : new Error(String(err));
            this.logger.warn('Kafka message processing failed', {
              topic,
              eventId: event.eventId,
              correlationId: event.correlationId,
              attempt,
              maxRetries,
              errorMessage: lastErr.message,
            });
            if (attempt < maxRetries) {
              await new Promise((r) => setTimeout(r, attempt * 500));
            }
          }
        }

        // Send to Dead Letter Queue
        if (this.options.dlqProducer) {
          try {
            const dlqTopic = `${topic}${DLQ_SUFFIX}`;
            await this.options.dlqProducer.publish(dlqTopic, {
              ...event,
              payload: {
                originalTopic: topic,
                failedAt: new Date().toISOString(),
                errorMessage: lastErr?.message || 'Unknown error',
                originalPayload: event.payload,
              },
            });
            this.logger.error('Sent failed message to DLQ', {
              dlqTopic,
              eventId: event.eventId,
              correlationId: event.correlationId,
            });
          } catch (dlqErr) {
            this.logger.error('Failed to publish to DLQ', {
              topic,
              eventId: event.eventId,
              errorMessage: dlqErr instanceof Error ? dlqErr.message : String(dlqErr),
            });
          }
        }
      },
    });

    this.logger.info('Kafka consumer running', {
      groupId: this.options.groupId,
      topics: this.options.topics,
    });
  }

  async stop(): Promise<void> {
    if (!this.connected) return;
    try {
      await this.consumer.disconnect();
      this.connected = false;
      this.logger.info('Kafka consumer disconnected', { groupId: this.options.groupId });
    } catch (err) {
      this.logger.warn('Kafka consumer disconnect error', {
        errorMessage: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
