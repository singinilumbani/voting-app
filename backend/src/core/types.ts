import type { AppConfig } from '../config/env.js';
import type { HealthController } from '../controllers/health.controller.js';
import type { Logger } from './logger.js';
import type { DbClient } from '../db/client.js';
import type { HostAuthController } from '../controllers/host-auth.controller.js';
import type { HostAuthServiceFactory } from '../middleware/host-auth-service-lifecycle.js';
import type { StationController } from '../controllers/station.controller.js';
import type { StationServiceFactory } from '../middleware/station-service-lifecycle.js';
import type { VotingController } from '../controllers/voting.controller.js';
import type { VotingServiceFactory } from '../middleware/voting-service-lifecycle.js';
import type { AnalyticsController } from '../controllers/analytics.controller.js';
import type { AnalyticsServiceFactory } from '../middleware/analytics-service-lifecycle.js';
import type { RosterController } from '../controllers/roster.controller.js';
import type { RosterServiceFactory } from '../middleware/roster-service-lifecycle.js';
import type { InvitationController } from '../controllers/invitation.controller.js';
import type { InvitationServiceFactory } from '../middleware/invitation-service-lifecycle.js';

export interface AppDependencies {
  config: AppConfig;
  healthController: HealthController;
  hostAuthController: HostAuthController;
  stationController: StationController;
  votingController: VotingController;
  analyticsController: AnalyticsController;
  rosterController: RosterController;
  invitationController: InvitationController;
  hostAuthServiceFactory: HostAuthServiceFactory;
  stationServiceFactory: StationServiceFactory;
  votingServiceFactory: VotingServiceFactory;
  analyticsServiceFactory: AnalyticsServiceFactory;
  rosterServiceFactory: RosterServiceFactory;
  invitationServiceFactory: InvitationServiceFactory;
  logger: Logger;
  requestTimeoutMs?: number;
  databaseClientProvider?: () => Promise<DbClient>;
  closeDatabaseClientAfterRequest?: boolean;
  closeDatabaseClient?: () => Promise<void>;
}
