import type { DbClient } from '../db/client.js';
import type { AuthenticatedHost } from '../services/host-auth.service.js';
import type { HostAuthService } from '../services/host-auth.service.js';
import type { AnalyticsService } from '../services/analytics.service.js';
import type { RosterService } from '../services/roster.service.js';
import type { InvitationService } from '../services/invitation.service.js';

declare global {
  namespace Express {
    interface Locals {
      databaseClient?: DbClient;
      authenticatedHost?: AuthenticatedHost;
      hostAuthService?: HostAuthService;
      analyticsService?: AnalyticsService;
      rosterService?: RosterService;
      invitationService?: InvitationService;
      clientIp?: string;
    }
  }
}

export {};
