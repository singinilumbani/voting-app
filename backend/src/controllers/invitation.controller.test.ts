import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AnalyticsController } from './analytics.controller.js';
import { InvitationController } from './invitation.controller.js';
import { RosterController } from './roster.controller.js';
import { StationController } from './station.controller.js';
import { createHostStationsRouter } from '../routes/host-stations.js';
import type { AuthenticatedHost, HostAuthService } from '../services/host-auth.service.js';
import type { InvitationService } from '../services/invitation.service.js';

describe('GET /api/v1/host/stations/:stationId/invitations/status', () => {
  it('returns nested numeric counts, boolean queuePending, and daily capacity', async () => {
    const authenticatedHost: AuthenticatedHost = {
      host: {
        id: 'host-1',
        username: 'audit-host',
        email: 'audit-host@example.test',
        accountType: 'LONG_TERM',
        plan: 'FREE',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        purgeAt: null,
        lastLoginAt: null
      },
      sessionId: 'session-1'
    };
    const hostAuthService = {
      authenticate: async () => authenticatedHost
    } as unknown as HostAuthService;
    const invitationService = {
      status: async () => ({
        counts: { total: 11, notSent: 2, queued: 3, sent: 5, failed: 1 },
        queuePending: true,
        estimatedDailyCapacity: 300
      })
    } as unknown as InvitationService;
    const app = express();
    app.use((_request, response, next) => {
      response.locals.hostAuthService = hostAuthService;
      response.locals.invitationService = invitationService;
      next();
    });
    app.use(
      '/api/v1/host/stations',
      createHostStationsRouter(
        new StationController(),
        new AnalyticsController(),
        new RosterController(),
        new InvitationController()
      )
    );

    const response = await request(app)
      .get('/api/v1/host/stations/station-1/invitations/status')
      .set('Cookie', 'host_session=test-session');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      counts: { total: 11, notSent: 2, queued: 3, sent: 5, failed: 1 },
      queuePending: true,
      estimatedDailyCapacity: 300
    });
    expect(typeof response.body.queuePending).toBe('boolean');
    for (const value of Object.values(response.body.counts as Record<string, unknown>)) {
      expect(typeof value).toBe('number');
    }
  });
});
