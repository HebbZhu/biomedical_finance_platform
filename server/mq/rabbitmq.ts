import amqp, { Channel, ChannelModel, ConsumeMessage } from "amqplib";
import { log } from "../observability/logger";

export interface QueueConfig {
  name: string;
  durable?: boolean;
  autoDelete?: boolean;
  exclusive?: boolean;
}

export interface ExchangeConfig {
  name: string;
  type: "direct" | "topic" | "fanout" | "headers";
  durable?: boolean;
  autoDelete?: boolean;
}

export interface MessageHandler {
  (message: any, originalMessage: ConsumeMessage): Promise<void>;
}

export class RabbitMQService {
  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 5000;

  constructor(
    private url: string = process.env.RABBITMQ_URL || "amqp://localhost:5672",
  ) {}

  async connect(): Promise<void> {
    try {
      log.info("[RabbitMQ] Connecting to RabbitMQ...", { url: this.url });
      this.connection = await amqp.connect(this.url);
      this.channel = await this.connection.createChannel();
      this.reconnectAttempts = 0;

      this.connection.on("error", (err) => {
        log.error("[RabbitMQ] Connection error", { error: err.message });
      });

      this.connection.on("close", () => {
        log.warn("[RabbitMQ] Connection closed");
      });

      log.info("[RabbitMQ] Connected successfully");
    } catch (error) {
      log.error("[RabbitMQ] Failed to connect", {
        error: (error as Error).message,
      });
    }
  }

  async assertQueue(config: QueueConfig): Promise<void> {
    if (!this.channel) throw new Error("RabbitMQ channel not initialized");

    await this.channel.assertQueue(config.name, {
      durable: config.durable ?? true,
      autoDelete: config.autoDelete ?? false,
      exclusive: config.exclusive ?? false,
    });

    log.info("[RabbitMQ] Queue asserted", { queue: config.name });
  }

  async assertExchange(config: ExchangeConfig): Promise<void> {
    if (!this.channel) throw new Error("RabbitMQ channel not initialized");

    await this.channel.assertExchange(config.name, config.type, {
      durable: config.durable ?? true,
      autoDelete: config.autoDelete ?? false,
    });

    log.info("[RabbitMQ] Exchange asserted", {
      exchange: config.name,
      type: config.type,
    });
  }

  async bindQueue(
    queueName: string,
    exchangeName: string,
    routingKey: string = "",
  ): Promise<void> {
    if (!this.channel) throw new Error("RabbitMQ channel not initialized");

    await this.channel.bindQueue(queueName, exchangeName, routingKey);
    log.info("[RabbitMQ] Queue bound to exchange", {
      queue: queueName,
      exchange: exchangeName,
      routingKey,
    });
  }

  async publish(
    exchangeName: string,
    routingKey: string,
    message: any,
    options?: amqp.Options.Publish,
  ): Promise<void> {
    if (!this.channel) throw new Error("RabbitMQ channel not initialized");

    const content = Buffer.from(JSON.stringify(message));
    this.channel.publish(exchangeName, routingKey, content, {
      persistent: true,
      contentType: "application/json",
      ...options,
    });

    log.debug("[RabbitMQ] Message published", {
      exchange: exchangeName,
      routingKey,
      message,
    });
  }

  async sendToQueue(
    queueName: string,
    message: any,
    options?: amqp.Options.Publish,
  ): Promise<void> {
    if (!this.channel) throw new Error("RabbitMQ channel not initialized");

    const content = Buffer.from(JSON.stringify(message));
    this.channel.sendToQueue(queueName, content, {
      persistent: true,
      contentType: "application/json",
      ...options,
    });

    log.debug("[RabbitMQ] Message sent to queue", {
      queue: queueName,
      message,
    });
  }

  async consume(
    queueName: string,
    handler: MessageHandler,
    options?: amqp.Options.Consume,
  ): Promise<void> {
    if (!this.channel) throw new Error("RabbitMQ channel not initialized");

    await this.channel.consume(
      queueName,
      async (msg) => {
        if (!msg) return;

        try {
          const content = JSON.parse(msg.content.toString());
          log.debug("[RabbitMQ] Received message", {
            queue: queueName,
            content,
          });

          await handler(content, msg);
          this.channel!.ack(msg);
        } catch (error) {
          log.error("[RabbitMQ] Error processing message", {
            queue: queueName,
            error: (error as Error).message,
          });
          this.channel!.nack(msg, false, false);
        }
      },
      {
        noAck: false,
        ...options,
      },
    );

    log.info("[RabbitMQ] Consumer started", { queue: queueName });
  }

  async close(): Promise<void> {
    if (this.channel) {
      await this.channel.close();
    }
    if (this.connection) {
      await this.connection.close();
    }
    log.info("[RabbitMQ] Connection closed");
  }
}

let rabbitMQInstance: RabbitMQService | null = null;

export function getRabbitMQService(): RabbitMQService {
  if (!rabbitMQInstance) {
    rabbitMQInstance = new RabbitMQService();
  }
  return rabbitMQInstance;
}

export const QUEUES = {
  ANALYSIS_TASKS: "analysis.tasks",
  VALUATION_TASKS: "valuation.tasks",
  WECHAT_CRAWLER: "wechat.crawler",
  COMPANY_ANALYSIS: "company.analysis",
  NOTIFICATIONS: "notifications",
  DEAD_LETTER: "dead.letter",
} as const;

export const EXCHANGES = {
  ANALYSIS: "analysis.exchange",
  VALUATION: "valuation.exchange",
  EVENTS: "events.exchange",
} as const;
