import { describe, expect, it } from 'vitest';
import { loadConfig } from './env.js';

describe('loadConfig', () => {
  it('parses Workers-compatible bindings and default values', () => {
    expect(
      loadConfig({
        APP_ENV: 'production',
        CORS_ORIGINS: 'https://app.example,https://admin.example'
      })
    ).toEqual({
      appEnv: 'production',
      dbDriver: 'pg',
      port: 8787,
      appBaseUrl: 'http://localhost:3000',
      cookieDomain: '',
      trustedProxy: 'cloudflare',
      passwordHashIterations: 5_000,
      passwordHashTargetIterations: 600_000,
      passwordHashMaxIterations: 5_000,
      enableEmailVerification: false,
      emailProvider: 'console',
      emailFrom: 'noreply@example.test',
      cloudinaryUploadFolder: 'voting-app',
      cloudinaryEnvPrefix: 'prod',
      publicPollBallotCeiling: 2_500,
      rosterMaxMembers: 2_500,
      emailProviderKeys: [],
      retentionDays: 4,
      abandonedAccountDays: 30,
      sessionTtlDays: 30,
      emailVerificationTtlHours: 24,
      passwordResetTtlHours: 1,
      passwordMinLength: 12,
      passwordMaxLength: 128,
      dbStatementTimeoutMs: 8000,
      rateLimitIpMultiplier: 1,
      restrictedSigninPerIpPerMinute: 20,
      rosterImportPerHostPerHour: 20,
      rosterManualPerHostPerHour: 120,
      invitationDispatchPerStationPerHour: 6,
      invitationResendPerMemberPerHour: 10,
      corsOrigins: ['https://app.example', 'https://admin.example']
    });
  });

  it('parses authentication settings and requires a Brevo API key', () => {
    expect(
      loadConfig({
        PASSWORD_HASH_ITERATIONS: '25000',
        PASSWORD_HASH_MAX_ITERATIONS: '25000',
        ENABLE_EMAIL_VERIFICATION: 'true',
        COOKIE_DOMAIN: '.example.test',
        APP_BASE_URL: 'https://app.example.test'
      })
    ).toMatchObject({
      passwordHashIterations: 25_000,
      passwordHashTargetIterations: 600_000,
      passwordHashMaxIterations: 25_000,
      enableEmailVerification: true,
      cookieDomain: '.example.test'
    });
    expect(() => loadConfig({ EMAIL_PROVIDER: 'brevo' })).toThrow();
  });

  it('parses database driver settings and rejects invalid settings', () => {
    expect(
      loadConfig({
        DB_DRIVER: 'neon',
        DATABASE_URL: 'postgres://user:password@localhost/vote_app_dev'
      })
    ).toMatchObject({
      dbDriver: 'neon',
      databaseUrl: 'postgres://user:password@localhost/vote_app_dev'
    });

    expect(() => loadConfig({ DB_DRIVER: 'sqlite' })).toThrow();
    expect(() => loadConfig({ DATABASE_URL: 'not-a-url' })).toThrow();
  });

  it('loads Cloudinary upload credentials and folder settings', () => {
    expect(
      loadConfig({
        CLOUDINARY_CLOUD_NAME: 'cloud-name',
        CLOUDINARY_API_KEY: 'api-key',
        CLOUDINARY_API_SECRET: 'api-secret',
        CLOUDINARY_UPLOAD_FOLDER: 'custom-folder'
      })
    ).toMatchObject({
      cloudinaryCloudName: 'cloud-name',
      cloudinaryApiKey: 'api-key',
      cloudinaryApiSecret: 'api-secret',
      cloudinaryUploadFolder: 'custom-folder'
    });
  });

  it('rejects an invalid port and non-origin CORS URL', () => {
    expect(() => loadConfig({ PORT: '70000' })).toThrow();
    expect(() => loadConfig({ CORS_ORIGINS: 'https://example.com/path' })).toThrow();
  });

  it('rejects malformed or unrelated cookie domains', () => {
    expect(() => loadConfig({ COOKIE_DOMAIN: 'https://example.test' })).toThrow();
    expect(() =>
      loadConfig({
        COOKIE_DOMAIN: '.other.test',
        APP_BASE_URL: 'https://app.example.test'
      })
    ).toThrow();
  });

  it('limits raw-data retention to the supported 3-to-5-day window', () => {
    expect(loadConfig({ RETENTION_DAYS: '3' }).retentionDays).toBe(3);
    expect(loadConfig({ RETENTION_DAYS: '4' }).retentionDays).toBe(4);
    expect(loadConfig({ RETENTION_DAYS: '5' }).retentionDays).toBe(5);
    expect(() => loadConfig({ RETENTION_DAYS: '2' })).toThrow();
    expect(() => loadConfig({ RETENTION_DAYS: '6' })).toThrow();
    expect(() => loadConfig({ RETENTION_DAYS: '6' })).toThrow();
    expect(() => loadConfig({ RETENTION_DAYS: '15' })).toThrow();
  });

  it('loads account lifecycle and password policy defaults and validation', () => {
    expect(loadConfig({})).toMatchObject({
      abandonedAccountDays: 30,
      sessionTtlDays: 30,
      emailVerificationTtlHours: 24,
      passwordResetTtlHours: 1,
      passwordMinLength: 12,
      passwordMaxLength: 128
    });
    expect(() => loadConfig({ PASSWORD_MIN_LENGTH: '129' })).toThrow();
    expect(() => loadConfig({
      PASSWORD_MIN_LENGTH: '100',
      PASSWORD_MAX_LENGTH: '90'
    })).toThrow();
  });

  it('requires a long proxy shared secret in vercel mode', () => {
    expect(() => loadConfig({ TRUSTED_PROXY: 'vercel' })).toThrow();
    expect(() => loadConfig({
      TRUSTED_PROXY: 'vercel',
      PROXY_SHARED_SECRET: 'too-short'
    })).toThrow();
    expect(loadConfig({
      TRUSTED_PROXY: 'vercel',
      PROXY_SHARED_SECRET: '12345678901234567890123456789012'
    }).trustedProxy).toBe('vercel');
  });

  it('defaults load limits and rejects production IP multiplier', () => {
    expect(loadConfig({})).toMatchObject({
      dbStatementTimeoutMs: 8000,
      rateLimitIpMultiplier: 1,
      restrictedSigninPerIpPerMinute: 20,
      rosterImportPerHostPerHour: 20,
      rosterManualPerHostPerHour: 120,
      invitationDispatchPerStationPerHour: 6,
      invitationResendPerMemberPerHour: 10
    });
    expect(loadConfig({
      APP_ENV: 'staging',
      RATE_LIMIT_IP_MULTIPLIER: '10'
    }).rateLimitIpMultiplier).toBe(10);
    expect(() => loadConfig({
      APP_ENV: 'production',
      RATE_LIMIT_IP_MULTIPLIER: '10'
    })).toThrow();
  });
});
