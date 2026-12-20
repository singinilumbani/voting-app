import { describe, expect, it } from 'vitest';
import { CloudinaryService } from './cloudinary.service.js';
import { createLogger } from '../core/logger.js';

function config() {
  return {
    cloudinaryCloudName: 'test-cloud',
    cloudinaryApiKey: 'test-api-key',
    cloudinaryApiSecret: 'test-api-secret',
    cloudinaryUploadFolder: 'voting-app',
    cloudinaryEnvPrefix: 'dev' as const
  };
}

describe('CloudinaryService', () => {
  it.each([
    {
      kind: 'candidate_photo' as const,
      candidateUuid: '00000000-0000-4000-8000-000000000001',
      expectedPreset: 'candidate_photo_signed' as const,
      expectedPublicId: 'dev/staging/host-1/draft-1/00000000-0000-4000-8000-000000000001'
    },
    {
      kind: 'host_branding' as const,
      expectedPreset: 'host_branding_signed' as const,
      expectedPublicId: 'dev/staging/host-1/draft-1/logo'
    }
  ])('returns an upload contract and matching signature for $kind', async (testCase) => {
    const service = new CloudinaryService(config(), createLogger(), fetch, () =>
      new Date('2026-01-01T00:00:00Z')
    );
    const result = await service.signUpload({
      kind: testCase.kind,
      hostId: 'host-1',
      stationId: 'station-1',
      draftSessionId: 'draft-1',
      ...(testCase.candidateUuid ? { candidateUuid: testCase.candidateUuid } : {})
    });
    expect(result.publicId).toBe(testCase.expectedPublicId);
    expect(result.assetFolder).toBe('voting-app/dev/staging/host-1/draft-1/');
    expect(result.uploadPreset).toBe(testCase.expectedPreset);
    expect(typeof result.overwrite).toBe('boolean');
    expect(result.overwrite).toBe(true);
    expect(result.tags).toBe('account_type,station_id');
    expect(result.allowedFormats).toBe('jpg,png,webp');
    expect(result.timestamp).toBe(Date.parse('2026-01-01T00:00:00Z') / 1000);
    expect(result.signature).toMatch(/^[0-9a-f]{40}$/u);
    expect(result.maxBytes).toBe(2_097_152);
    expect(result.constraints).toEqual({ maxBytes: 2_097_152 });

    const signedParameters = {
      allowed_formats: result.allowedFormats,
      asset_folder: result.assetFolder,
      overwrite: String(result.overwrite),
      public_id: result.publicId,
      tags: result.tags,
      timestamp: String(result.timestamp),
      upload_preset: result.uploadPreset
    };
    const signingString = Object.entries(signedParameters)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, value]) => `${key}=${value}`)
      .join('&') + config().cloudinaryApiSecret;
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(signingString));
    const expectedSignature = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');
    expect(result.signature).toBe(expectedSignature);

    const responseBody = JSON.parse(JSON.stringify(result)) as Record<string, unknown>;
    expect(typeof responseBody.cloudName).toBe('string');
    expect(responseBody.cloudName).toBe('test-cloud');
    expect(typeof responseBody.apiKey).toBe('string');
    expect((responseBody.apiKey as string).length).toBeGreaterThan(0);
    expect(typeof responseBody.timestamp).toBe('number');
    expect(typeof responseBody.signature).toBe('string');
    expect(typeof responseBody.publicId).toBe('string');
    expect(typeof responseBody.assetFolder).toBe('string');
    expect(typeof responseBody.uploadPreset).toBe('string');
    expect(typeof responseBody.overwrite).toBe('boolean');
    expect(responseBody).not.toHaveProperty('apiSecret');
    expect(responseBody).not.toHaveProperty('api_secret');
    expect(responseBody).not.toHaveProperty('url');
    expect(responseBody).not.toHaveProperty('secure_url');
    expect(responseBody).not.toHaveProperty('secureUrl');
    expect(JSON.stringify(responseBody)).not.toContain('res.cloudinary.com');
  });

  it('rejects staging public IDs owned by another host', () => {
    const service = new CloudinaryService(config(), createLogger());
    expect(
      service.assertOwnsHostStagingPublicId(
        'host-1',
        'dev/staging/host-2/draft-1/candidate'
      )
    ).toBe(false);
  });

  it('renames a staging asset and returns public_id', async () => {
    const fetcher = (async () => new Response(
      JSON.stringify({ public_id: 'dev/elections/host-1/station-1/candidates/candidate-1' }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    )) as typeof fetch;
    const service = new CloudinaryService(config(), createLogger(), fetcher);
    await expect(
      service.rename(
        'dev/staging/host-1/draft-1/candidate-1',
        'dev/elections/host-1/station-1/candidates/candidate-1'
      )
    ).resolves.toBe('dev/elections/host-1/station-1/candidates/candidate-1');
  });

  it('purges only staging assets older than 48 hours', async () => {
    let deletedBody = '';
    const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
      if (init?.method === 'DELETE') {
        deletedBody = String(init.body);
        return new Response('{}', { status: 200 });
      }
      return new Response(JSON.stringify({
        resources: [
          { public_id: 'dev/staging/old', created_at: '2025-12-01T00:00:00Z' },
          { public_id: 'dev/staging/new', created_at: '2026-01-01T00:00:00Z' }
        ]
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    const service = new CloudinaryService(config(), createLogger(), fetcher, () =>
      new Date('2026-01-02T00:00:00Z')
    );
    await expect(service.purgeStagingOlderThan()).resolves.toBe(1);
    expect(decodeURIComponent(deletedBody)).toContain('dev/staging/old');
    expect(decodeURIComponent(deletedBody)).not.toContain('dev/staging/new');
  });

  it('deletes election prefix and folder', async () => {
    const calls: Array<{ method?: string; url: string }> = [];
    const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ method: init?.method, url: String(input) });
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    const service = new CloudinaryService(config(), createLogger(), fetcher);
    await expect(service.deleteElectionAssets('host-1', 'station-1')).resolves.toBe(true);
    expect(calls.some((call) => call.method === 'DELETE' && call.url.includes('/resources/image/upload'))).toBe(true);
    expect(calls.some((call) => call.method === 'DELETE' && call.url.includes('/folders/'))).toBe(true);
  });

  it('returns false without throwing when prefix purge fails', async () => {
    const fetcher = (async () => new Response('{}', { status: 500 })) as typeof fetch;
    const service = new CloudinaryService(config(), createLogger(), fetcher);
    await expect(service.deleteElectionAssets('host-1', 'station-1')).resolves.toBe(false);
  });

  it('does not log API secrets', async () => {
    const entries: Array<Record<string, unknown>> = [];
    const logger = {
      info: (entry: Record<string, unknown>) => entries.push(entry),
      warn: (entry: Record<string, unknown>) => entries.push(entry),
      error: (entry: Record<string, unknown>) => entries.push(entry)
    };
    const fetcher = (async () => new Response('{}', { status: 500 })) as typeof fetch;
    const service = new CloudinaryService(config(), logger, fetcher);
    await service.deleteElectionAssets('host-1', 'station-1');
    expect(JSON.stringify(entries)).not.toContain('test-api-secret');
  });
});
