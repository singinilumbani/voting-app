import type { AppConfig } from './config/env.js';
import { HealthController } from './controllers/health.controller.js';
import { createLogger } from './core/logger.js';
import type { AppDependencies } from './core/types.js';
import { HealthService } from './services/health.service.js';
import type { DbClient, DbClientFactory } from './db/client.js';
import { HostAuthController } from './controllers/host-auth.controller.js';
import { createEmailService } from './services/email.service.js';
import { Pbkdf2PasswordHasher } from './services/password-hasher.js';
import {
  CloudflareRateLimiter,
  DatabaseRateLimiter,
  type CloudflareRateLimitBinding
} from './services/rate-limiter.js';
import { RateLimitRepository } from './repositories/rate-limit.repository.js';
import { HostAuthRepository } from './repositories/host-auth.repository.js';
import { HostAuthService } from './services/host-auth.service.js';
import type { EmailService } from './services/email.service.js';
import type { PasswordHasher } from './services/password-hasher.js';
import type { RateLimiter } from './services/rate-limiter.js';
import { StationController } from './controllers/station.controller.js';
import { StationRepository } from './repositories/station.repository.js';
import { StationService } from './services/station.service.js';
import { VotingController } from './controllers/voting.controller.js';
import { VotingRepository } from './repositories/voting.repository.js';
import { VotingService } from './services/voting.service.js';
import { AnalyticsController } from './controllers/analytics.controller.js';
import { AnalyticsRepository } from './repositories/analytics.repository.js';
import { AnalyticsService } from './services/analytics.service.js';
import { InMemoryAnalyticsSnapshotCache } from './services/analytics.repository.js';
import { EmailRepository } from './repositories/email.repository.js';
import { RosterController } from './controllers/roster.controller.js';
import { RosterRepository } from './repositories/roster.repository.js';
import { RosterService } from './services/roster.service.js';
import { InvitationController } from './controllers/invitation.controller.js';
import { InvitationService } from './services/invitation.service.js';
import { EmailDispatcherService } from './services/email.service.js';
import { CloudinaryService } from './services/cloudinary.service.js';

export function createContainer(
  config: AppConfig,
  options: {
    databaseClientScope?: 'shared' | 'request';
    createDatabaseClient?: DbClientFactory;
    emailService?: EmailService;
    passwordHasher?: PasswordHasher;
    rateLimiter?: RateLimiter;
    rateLimitBindings?: {
      strict?: CloudflareRateLimitBinding;
      loose?: CloudflareRateLimitBinding;
    };
  } = {}
): AppDependencies {
  const healthService = new HealthService(config);
  const logger = createLogger();
  const passwordHasher =
    options.passwordHasher ?? new Pbkdf2PasswordHasher(config.passwordHashIterations);
  const createRateLimiter = (
    client: DbClient,
    policy: 'strict' | 'loose',
    namespace: string,
    limit: number,
    windowMs: number,
    scalePerIp = false
  ): RateLimiter => {
    const effectiveLimit = scalePerIp
      ? Math.ceil(limit * config.rateLimitIpMultiplier)
      : limit;
    const secret = config.tokenHmacSecret;
    if (!secret) {
      return {
        consume() {
          throw new Error('TOKEN_HMAC_SECRET is required for rate limiting');
        }
      };
    }
    const binding = options.rateLimitBindings?.[policy];
    if (binding && config.appEnv === 'production') {
      return new CloudflareRateLimiter(binding, secret, namespace);
    }
    return new DatabaseRateLimiter(RateLimitRepository.fromClient(client), secret, effectiveLimit, windowMs);
  };
  const hostAuthServiceFactory = (client: DbClient) =>
    new HostAuthService(HostAuthRepository.fromClient(client), {
      config,
      passwordHasher,
      emailService: options.emailService ??
        createEmailService(config, logger, EmailRepository.fromClient(client)),
      rateLimiter:
        options.rateLimiter ?? createRateLimiter(client, 'strict', 'host-auth', 20, 15 * 60 * 1000),
      ipRateLimiter: createRateLimiter(
        client,
        'strict',
        'host-auth-ip',
        20,
        15 * 60 * 1000,
        true
      ),
      cloudinary: new CloudinaryService(config, logger)
    });
  const stationServiceFactory = (client: DbClient) => {
    const cloudinary = new CloudinaryService(config, logger);
    return new StationService(StationRepository.fromClient(client), { config, cloudinary });
  };
  const votingServiceFactory = (client: DbClient) =>
    new VotingService(VotingRepository.fromClient(client), {
      config,
      ipRateLimiter: createRateLimiter(
        client,
        'loose',
        'voting-ip',
        config.restrictedSigninPerIpPerMinute,
        60_000,
        true
      )
    });
  const analyticsCache = new InMemoryAnalyticsSnapshotCache();
  const analyticsServiceFactory = (client: DbClient) =>
    new AnalyticsService(AnalyticsRepository.fromClient(client), analyticsCache);
  const rosterServiceFactory = (client: DbClient) =>
    new RosterService(RosterRepository.fromClient(client), {
      config,
      importRateLimiter: createRateLimiter(
        client,
        'strict',
        'roster-import',
        config.rosterImportPerHostPerHour,
        60 * 60 * 1000
      ),
      manualRateLimiter: createRateLimiter(
        client,
        'strict',
        'roster-manual',
        config.rosterManualPerHostPerHour,
        60 * 60 * 1000
      )
    });
  const invitationServiceFactory = (client: DbClient) => {
    const rosterRepository = RosterRepository.fromClient(client);
    const dispatcher = new EmailDispatcherService(
      config,
      EmailRepository.fromClient(client),
      logger
    );
    return new InvitationService(
      rosterRepository,
      dispatcher,
      config,
      createRateLimiter(
        client,
        'strict',
        'invitation-dispatch',
        config.invitationDispatchPerStationPerHour,
        60 * 60 * 1000
      ),
      createRateLimiter(
        client,
        'strict',
        'invitation-resend',
        config.invitationResendPerMemberPerHour,
        60 * 60 * 1000
      )
    );
  };
  const databaseClientScope = options.databaseClientScope ?? 'shared';
  const createDatabaseClient = options.createDatabaseClient;
  if (config.databaseUrl && !createDatabaseClient) {
    throw new Error('A database client factory is required when DATABASE_URL is configured');
  }
  let sharedDatabaseClient: ReturnType<DbClientFactory> | undefined;
  const databaseClientProvider =
    config.databaseUrl && createDatabaseClient
      ? () => {
          if (databaseClientScope === 'request') {
            return createDatabaseClient(config);
          }

          sharedDatabaseClient ??= createDatabaseClient(config);
          return sharedDatabaseClient;
        }
      : undefined;

  const dependencies: AppDependencies = {
    config,
    healthController: new HealthController(healthService),
    hostAuthController: new HostAuthController(config),
    stationController: new StationController(),
    votingController: new VotingController(),
    analyticsController: new AnalyticsController(),
    rosterController: new RosterController(),
    invitationController: new InvitationController(),
    hostAuthServiceFactory,
    stationServiceFactory,
    votingServiceFactory,
    analyticsServiceFactory,
    rosterServiceFactory,
    invitationServiceFactory,
    logger,
    requestTimeoutMs: 30_000,
    ...(databaseClientProvider === undefined ? {} : { databaseClientProvider }),
    ...(databaseClientScope === 'request'
      ? { closeDatabaseClientAfterRequest: true }
      : { closeDatabaseClient: async () => (await sharedDatabaseClient)?.close() })
  };

  return dependencies;
}
