import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createContainer } from './container.js';
import { createDbClient } from './db/factory.js';
import { config as loadDotenv } from 'dotenv';
import { createLogger } from './core/logger.js';
import { EmailRepository } from './repositories/email.repository.js';
import { EmailDispatcherService } from './services/email.service.js';
import { LocalScheduler } from './modules/jobs/local-scheduler.js';
import { JobsRepository } from './modules/jobs/jobs.repository.js';
import { stationTick } from './modules/jobs/jobs.js';

loadDotenv({ path: '.env.local' });

const config = loadConfig(process.env);
const dependencies = createContainer(config, { createDatabaseClient: createDbClient });
const app = createApp(dependencies);
const logger = createLogger();
const scheduler = new LocalScheduler({
  appEnv: config.appEnv,
  enabled: config.enableLocalScheduler,
  pollIntervalMs: config.localQueuePollIntervalMs,
  logger,
  runJob: async () => {
    const client = await createDbClient(config);
    try {
      const stationResult = await stationTick(JobsRepository.fromClient(client), {
        now: new Date(),
        retentionDays: config.retentionDays,
        abandonedAccountDays: config.abandonedAccountDays
      });
      logger.info({ event: 'jobs.station_tick.completed', ...stationResult });

      const dispatcher = new EmailDispatcherService(
        config,
        EmailRepository.fromClient(client),
        logger
      );
      logger.info({
        event: 'jobs.email_queue.completed',
        ...await dispatcher.processEmailQueue(20)
      });
    } finally {
      await client.close();
    }
  }
});

const server = app.listen(config.port, '0.0.0.0', () => {
  console.info(`Backend listening on port ${config.port}`);
  if (scheduler.start()) {
    logger.info({
      event: 'jobs.local_scheduler.started',
      pollIntervalMs: config.localQueuePollIntervalMs
    });
  }
});
server.requestTimeout = 30_000;
server.headersTimeout = 35_000;

async function shutdown(): Promise<void> {
  await scheduler.stop();
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await dependencies.closeDatabaseClient?.();
}

process.once('SIGINT', () => {
  void shutdown().catch(() => {
    console.error('Database or HTTP server shutdown failed');
    process.exitCode = 1;
  });
});
process.once('SIGTERM', () => {
  void shutdown().catch(() => {
    console.error('Database or HTTP server shutdown failed');
    process.exitCode = 1;
  });
});
