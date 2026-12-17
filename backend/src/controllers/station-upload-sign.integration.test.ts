import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { AnalyticsController } from './analytics.controller.js';
import { InvitationController } from './invitation.controller.js';
import { RosterController } from './roster.controller.js';
import { StationController } from './station.controller.js';
import { createLogger } from '../core/logger.js';
import { CloudinaryService } from '../services/cloudinary.service.js';
import { createHostStationsRouter } from '../routes/host-stations.js';
import type { HostAuthService } from '../services/host-auth.service.js';

describe('POST /api/v1/host/stations/:stationId/uploads/sign', () => {
  it.each([
    {
      kind: 'candidate_photo' as const,
      candidateUuid: '00000000-0000-4000-8000-000000000001',
      uploadPreset: 'candidate_photo_signed'
    },
    {
      kind: 'host_branding' as const,
      uploadPreset: 'host_branding_signed'
    }
  ])('returns the public $kind upload contract', async (testCase) => {
    const cloudinary = new CloudinaryService({
      cloudinaryCloudName: 'test-cloud',
      cloudinaryApiKey: 'test-api-key',
      cloudinaryApiSecret: 'test-api-secret',
      cloudinaryUploadFolder: 'voting-app',
      cloudinaryEnvPrefix: 'dev'
    }, createLogger(), fetch, () => new Date('2026-01-01T00:00:00Z'));
    const hostAuthService = {
      authenticate: async () => ({
        host: { id: 'host-1' },
        sessionId: 'session-1'
      })
    } as unknown as HostAuthService;
    const stationService = {
      signUpload: (hostId: string, stationId: string, input: {
        kind: 'candidate_photo' | 'host_branding';
        candidateUuid?: string;
        draftSessionId: string;
      }) => cloudinary.signUpload({
        kind: input.kind,
        hostId,
        stationId,
        draftSessionId: input.draftSessionId,
        candidateUuid: input.candidateUuid
      })
    };
    const app = express();
    app.use(express.json());
    app.use((_request, response, next) => {
      response.locals.hostAuthService = hostAuthService;
      response.locals.stationService = stationService;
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
      .post('/api/v1/host/stations/station-1/uploads/sign')
      .set('Cookie', 'host_session=test-session')
      .send({
        kind: testCase.kind,
        ...(testCase.candidateUuid ? { candidateUuid: testCase.candidateUuid } : {}),
        draftSessionId: 'draft-1'
      });

    expect(response.status).toBe(200);
    expect(response.body.uploadPreset).toBe(testCase.uploadPreset);
    expect(typeof response.body.overwrite).toBe('boolean');
    expect(typeof response.body.timestamp).toBe('number');
    expect(typeof response.body.cloudName).toBe('string');
    expect(response.body.cloudName).toBe('test-cloud');
    expect(typeof response.body.apiKey).toBe('string');
    expect(response.body.apiKey.length).toBeGreaterThan(0);
    expect(typeof response.body.signature).toBe('string');
    expect(typeof response.body.publicId).toBe('string');
    expect(typeof response.body.assetFolder).toBe('string');
    expect(response.body.constraints).toEqual({ maxBytes: 2_097_152 });
    expect(response.body).not.toHaveProperty('apiSecret');
    expect(response.body).not.toHaveProperty('api_secret');
  });
});
