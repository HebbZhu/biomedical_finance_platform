import { getRabbitMQService, QUEUES, EXCHANGES } from "./rabbitmq";
import { log } from "../observability/logger";

export async function initRabbitMQ(): Promise<void> {
  if (!process.env.RABBITMQ_URL) {
    log.info("[RabbitMQ] RABBITMQ_URL not set, skipping initialization");
    return;
  }

  try {
    const mq = getRabbitMQService();
    await mq.connect();

    await mq.assertExchange({
      name: EXCHANGES.ANALYSIS,
      type: "topic",
      durable: true,
    });

    await mq.assertExchange({
      name: EXCHANGES.VALUATION,
      type: "direct",
      durable: true,
    });

    await mq.assertExchange({
      name: EXCHANGES.EVENTS,
      type: "fanout",
      durable: true,
    });

    await mq.assertQueue({ name: QUEUES.ANALYSIS_TASKS, durable: true });
    await mq.assertQueue({ name: QUEUES.VALUATION_TASKS, durable: true });
    await mq.assertQueue({ name: QUEUES.WECHAT_CRAWLER, durable: true });
    await mq.assertQueue({ name: QUEUES.COMPANY_ANALYSIS, durable: true });
    await mq.assertQueue({ name: QUEUES.NOTIFICATIONS, durable: true });
    await mq.assertQueue({ name: QUEUES.DEAD_LETTER, durable: true });

    await mq.bindQueue(QUEUES.ANALYSIS_TASKS, EXCHANGES.ANALYSIS, "analysis.#");
    await mq.bindQueue(
      QUEUES.VALUATION_TASKS,
      EXCHANGES.VALUATION,
      "valuation",
    );
    await mq.bindQueue(QUEUES.NOTIFICATIONS, EXCHANGES.EVENTS);

    log.info("[RabbitMQ] Initialization complete");
  } catch (error) {
    log.warn("[RabbitMQ] Initialization failed, proceeding without RabbitMQ", {
      error: (error as Error).message,
    });
  }
}

export { getRabbitMQService, QUEUES, EXCHANGES } from "./rabbitmq";
export type {
  RabbitMQService,
  QueueConfig,
  ExchangeConfig,
  MessageHandler,
} from "./rabbitmq";
