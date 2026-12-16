import { z } from 'zod';

const validOrigin = z
  .string()
  .url()
  .refine((value) => {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin === value;
  });

const configSchema = z
  .object({
    APP_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    DB_DRIVER: z.enum(['pg', 'neon']).default('pg'),
    ENABLE_LOCAL_SCHEDULER: z.preprocess(
      (value) => (value === 'true' ? true : value === 'false' ? false : value),
      z.boolean().optional()
    ),
    LOCAL_QUEUE_POLL_INTERVAL_MS: z.coerce.number().int().min(1000).default(5000),
    DATABASE_URL: z.string().url().optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(8787),
    APP_BASE_URL: z.string().url().default('http://localhost:3000'),
    COOKIE_DOMAIN: z
      .string()
      .refine(
        (value) =>
          value === '' || /^(?:\.)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/iu.test(value),
        'COOKIE_DOMAIN must be a parent domain hostname without a scheme or path'
      )
      .default(''),
    TRUSTED_PROXY: z.enum(['none', 'cloudflare', 'vercel']).default('cloudflare'),
    PROXY_SHARED_SECRET: z.string().min(32).optional(),
    PASSWORD_HASH_ITERATIONS: z.coerce.number().int().min(1).default(5_000),
    PASSWORD_HASH_TARGET_ITERATIONS: z.coerce.number().int().min(1).default(600_000),
    PASSWORD_HASH_MAX_ITERATIONS: z.coerce.number().int().min(1).default(5_000),
    ENABLE_EMAIL_VERIFICATION: z.preprocess(
      (value) => (value === 'true' ? true : value === 'false' ? false : value),
      z.boolean().default(false)
    ),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    CLOUDINARY_UPLOAD_FOLDER: z.string().default('voting-app'),
    CLOUDINARY_ENV_PREFIX: z.enum(['dev', 'prod']).optional(),
    TOKEN_HMAC_SECRET: z.string().min(32).optional(),
    SESSION_SECRET: z.string().min(32).optional(),
    EMAIL_PAYLOAD_SECRET: z.string().min(32).optional(),
    EMAIL_PROVIDER_KEYS: z.string().default('[]'),
    PUBLIC_POLL_BALLOT_CEILING: z.coerce.number().int().min(1).default(2500),
    ROSTER_MAX_MEMBERS: z.coerce.number().int().min(1).max(50000).default(2500),
    RETENTION_DAYS: z.coerce.number().int().min(3).max(5).default(4),
    ABANDONED_ACCOUNT_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    EMAIL_VERIFICATION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    PASSWORD_RESET_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(1),
    PASSWORD_MIN_LENGTH: z.coerce.number().int().min(1).max(128).default(12),
    PASSWORD_MAX_LENGTH: z.coerce.number().int().min(1).max(128).default(128),
    DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(100).max(120_000).default(8000),
    RATE_LIMIT_IP_MULTIPLIER: z.coerce.number().int().min(1).max(100).default(1),
    RESTRICTED_SIGNIN_PER_IP_PER_MINUTE: z.coerce.number().int().min(1).max(10000).default(20),
    ROSTER_IMPORT_PER_HOST_PER_HOUR: z.coerce.number().int().min(1).max(10000).default(20),
    ROSTER_MANUAL_PER_HOST_PER_HOUR: z.coerce.number().int().min(1).max(10000).default(120),
    INVITATION_DISPATCH_PER_STATION_PER_HOUR: z.coerce.number().int().min(1).max(10000).default(6),
    INVITATION_RESEND_PER_MEMBER_PER_HOUR: z.coerce.number().int().min(1).max(10000).default(10),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
      )
      .pipe(z.array(validOrigin).min(1))
  })
  .superRefine((value, context) => {
    if (value.APP_ENV === 'production' && value.RATE_LIMIT_IP_MULTIPLIER !== 1) {
      context.addIssue({
        code: 'custom',
        message: 'RATE_LIMIT_IP_MULTIPLIER is allowed only outside production',
        path: ['RATE_LIMIT_IP_MULTIPLIER']
      });
    }
    if (
      value.ENABLE_LOCAL_SCHEDULER === true &&
      (value.APP_ENV === 'staging' || value.APP_ENV === 'production')
    ) {
      context.addIssue({
        code: 'custom',
        message: 'ENABLE_LOCAL_SCHEDULER is not allowed in staging or production',
        path: ['ENABLE_LOCAL_SCHEDULER']
      });
    }
    if (value.TRUSTED_PROXY === 'vercel' && !value.PROXY_SHARED_SECRET) {
      context.addIssue({
        code: 'custom',
        message: 'PROXY_SHARED_SECRET is required when TRUSTED_PROXY=vercel',
        path: ['PROXY_SHARED_SECRET']
      });
    }
    if (value.PASSWORD_HASH_ITERATIONS > value.PASSWORD_HASH_MAX_ITERATIONS) {
      context.addIssue({
        code: 'custom',
        message: 'PASSWORD_HASH_ITERATIONS must not exceed PASSWORD_HASH_MAX_ITERATIONS',
        path: ['PASSWORD_HASH_ITERATIONS']
      });
    }
    if (value.PASSWORD_MIN_LENGTH > value.PASSWORD_MAX_LENGTH) {
      context.addIssue({
        code: 'custom',
        message: 'PASSWORD_MIN_LENGTH must not exceed PASSWORD_MAX_LENGTH',
        path: ['PASSWORD_MIN_LENGTH']
      });
    }
    if (value.COOKIE_DOMAIN) {
      const domain = value.COOKIE_DOMAIN.replace(/^\./u, '').toLowerCase();
      const appHost = new URL(value.APP_BASE_URL).hostname.toLowerCase();
      if (appHost !== domain && !appHost.endsWith(`.${domain}`)) {
        context.addIssue({
          code: 'custom',
          message: 'COOKIE_DOMAIN must be the app host or one of its parent domains',
          path: ['COOKIE_DOMAIN']
        });
      }
    }
  });

export type EmailProviderKeyConfig = {
  id: string;
  provider: 'brevo' | 'resend' | 'mailjet' | 'console';
  apiKey: string;
  apiSecret?: string;
  from: string;
  dailyLimit: number;
};

export function parseEmailProviderKeys(value: string): EmailProviderKeyConfig[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('EMAIL_PROVIDER_KEYS must be valid JSON');
  }
  const schema = z.array(
    z.object({
      id: z.string().min(1),
      provider: z.enum(['brevo', 'resend', 'mailjet', 'console']),
      apiKey: z.string().min(1).optional().default(''),
      apiSecret: z.string().optional(),
      from: z.string().email(),
      dailyLimit: z.number().int().min(1).max(100000)
    })
  );
  const keys = schema.parse(parsed);
  if (new Set(keys.map((key) => key.id)).size !== keys.length) {
    throw new Error('EMAIL_PROVIDER_KEYS contains duplicate ids');
  }
  return keys;
}

export interface AppConfig {
  appEnv: z.infer<typeof configSchema>['APP_ENV'];
  dbDriver: z.infer<typeof configSchema>['DB_DRIVER'];
  enableLocalScheduler: boolean;
  localQueuePollIntervalMs: number;
  databaseUrl?: string;
  port: number;
  appBaseUrl: string;
  cookieDomain: string;
  trustedProxy: 'none' | 'cloudflare' | 'vercel';
  proxySharedSecret?: string;
  passwordHashIterations: number;
  passwordHashTargetIterations: number;
  passwordHashMaxIterations: number;
  enableEmailVerification: boolean;
  cloudinaryCloudName?: string;
  cloudinaryApiKey?: string;
  cloudinaryApiSecret?: string;
  cloudinaryUploadFolder: string;
  cloudinaryEnvPrefix: 'dev' | 'prod';
  tokenHmacSecret?: string;
  sessionSecret?: string;
  emailPayloadSecret?: string;
  emailProviderKeys: EmailProviderKeyConfig[];
  publicPollBallotCeiling: number;
  rosterMaxMembers: number;
  retentionDays: number;
  abandonedAccountDays: number;
  sessionTtlDays: number;
  emailVerificationTtlHours: number;
  passwordResetTtlHours: number;
  passwordMinLength: number;
  passwordMaxLength: number;
  dbStatementTimeoutMs: number;
  rateLimitIpMultiplier: number;
  restrictedSigninPerIpPerMinute: number;
  rosterImportPerHostPerHour: number;
  rosterManualPerHostPerHour: number;
  invitationDispatchPerStationPerHour: number;
  invitationResendPerMemberPerHour: number;
  corsOrigins: string[];
}

export function loadConfig(source: unknown): AppConfig {
  const parsed = configSchema.parse(source);

  return {
    appEnv: parsed.APP_ENV,
    dbDriver: parsed.DB_DRIVER,
    enableLocalScheduler: parsed.ENABLE_LOCAL_SCHEDULER ?? parsed.APP_ENV === 'development',
    localQueuePollIntervalMs: parsed.LOCAL_QUEUE_POLL_INTERVAL_MS,
    ...(parsed.DATABASE_URL === undefined ? {} : { databaseUrl: parsed.DATABASE_URL }),
    port: parsed.PORT,
    appBaseUrl: parsed.APP_BASE_URL,
    cookieDomain: parsed.COOKIE_DOMAIN,
    trustedProxy: parsed.TRUSTED_PROXY,
    ...(parsed.PROXY_SHARED_SECRET === undefined
      ? {}
      : { proxySharedSecret: parsed.PROXY_SHARED_SECRET }),
    passwordHashIterations: parsed.PASSWORD_HASH_ITERATIONS,
    passwordHashTargetIterations: parsed.PASSWORD_HASH_TARGET_ITERATIONS,
    passwordHashMaxIterations: parsed.PASSWORD_HASH_MAX_ITERATIONS,
    enableEmailVerification: parsed.ENABLE_EMAIL_VERIFICATION,
    ...(parsed.CLOUDINARY_CLOUD_NAME === undefined
      ? {}
      : { cloudinaryCloudName: parsed.CLOUDINARY_CLOUD_NAME }),
    ...(parsed.CLOUDINARY_API_KEY === undefined
      ? {}
      : { cloudinaryApiKey: parsed.CLOUDINARY_API_KEY }),
    ...(parsed.CLOUDINARY_API_SECRET === undefined
      ? {}
      : { cloudinaryApiSecret: parsed.CLOUDINARY_API_SECRET }),
    cloudinaryUploadFolder: parsed.CLOUDINARY_UPLOAD_FOLDER,
    cloudinaryEnvPrefix: parsed.CLOUDINARY_ENV_PREFIX ??
      (parsed.APP_ENV === 'production' ? 'prod' : 'dev'),
    ...(parsed.TOKEN_HMAC_SECRET === undefined
      ? {}
      : { tokenHmacSecret: parsed.TOKEN_HMAC_SECRET }),
    ...(parsed.SESSION_SECRET === undefined ? {} : { sessionSecret: parsed.SESSION_SECRET }),
    ...(parsed.EMAIL_PAYLOAD_SECRET === undefined
      ? {}
      : { emailPayloadSecret: parsed.EMAIL_PAYLOAD_SECRET }),
    emailProviderKeys: parseEmailProviderKeys(parsed.EMAIL_PROVIDER_KEYS),
    publicPollBallotCeiling: parsed.PUBLIC_POLL_BALLOT_CEILING,
    rosterMaxMembers: parsed.ROSTER_MAX_MEMBERS,
    retentionDays: parsed.RETENTION_DAYS,
    abandonedAccountDays: parsed.ABANDONED_ACCOUNT_DAYS,
    sessionTtlDays: parsed.SESSION_TTL_DAYS,
    emailVerificationTtlHours: parsed.EMAIL_VERIFICATION_TTL_HOURS,
    passwordResetTtlHours: parsed.PASSWORD_RESET_TTL_HOURS,
    passwordMinLength: parsed.PASSWORD_MIN_LENGTH,
    passwordMaxLength: parsed.PASSWORD_MAX_LENGTH,
    dbStatementTimeoutMs: parsed.DB_STATEMENT_TIMEOUT_MS,
    rateLimitIpMultiplier: parsed.RATE_LIMIT_IP_MULTIPLIER,
    restrictedSigninPerIpPerMinute: parsed.RESTRICTED_SIGNIN_PER_IP_PER_MINUTE,
    rosterImportPerHostPerHour: parsed.ROSTER_IMPORT_PER_HOST_PER_HOUR,
    rosterManualPerHostPerHour: parsed.ROSTER_MANUAL_PER_HOST_PER_HOUR,
    invitationDispatchPerStationPerHour: parsed.INVITATION_DISPATCH_PER_STATION_PER_HOUR,
    invitationResendPerMemberPerHour: parsed.INVITATION_RESEND_PER_MEMBER_PER_HOUR,
    corsOrigins: parsed.CORS_ORIGINS
  };
}
