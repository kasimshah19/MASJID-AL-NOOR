import 'dotenv/config';
import { z } from 'zod';
import { COOKIE_MODES, STORAGE_PROVIDERS } from './constants.js';

const PLACEHOLDER_SECRETS = new Set([
  'change_this_to_a_long_random_string',
  'your_jwt_secret_here',
  'secret',
  'changeme',
]);

const PLACEHOLDER_DB_TOKENS = [
  'your_mongodb_atlas_connection_string_here',
  '<db_username>',
  '<db_password>',
];

const parseOriginsList = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(5000),
    NODE_ENV: z.enum(['development', 'production', 'test']),
    MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
    CLIENT_URL: z.string().trim().min(1, 'CLIENT_URL is required'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
    JWT_EXPIRES_IN: z.string().trim().min(1, 'JWT_EXPIRES_IN is required'),
    COOKIE_MODE: z.enum([COOKIE_MODES.PROXY, COOKIE_MODES.CROSS_SITE]).optional(),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).optional(),
    ALLOW_INSECURE_LOCAL: z.enum(['true', 'false']).optional(),
    CONFIRM_RESET: z.string().trim().optional(),
    CONFIRM_MIGRATE: z.string().trim().optional(),
    STORAGE_PROVIDER: z
      .enum([
        STORAGE_PROVIDERS.CLOUDINARY,
        STORAGE_PROVIDERS.MEMORY,
        STORAGE_PROVIDERS.NONE,
      ])
      .optional(),
    TZ: z.string().trim().min(1).default('Asia/Kolkata'),
    ALADHAN_BASE_URL: z
      .string()
      .trim()
      .url('ALADHAN_BASE_URL must be a valid URL')
      .refine(
        (val) => {
          const protocol = new URL(val).protocol;
          return protocol === 'http:' || protocol === 'https:';
        },
        { message: 'ALADHAN_BASE_URL must use http or https protocol' }
      )
      .default('https://api.aladhan.com/v1'),
    PRAYER_CALC_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(200)
      .max(30000)
      .default(5000),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    UPLOAD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    API_RATE_LIMIT_MAX: z.coerce.number().int().positive().optional(),
    PUBLIC_RATE_LIMIT_MAX: z.coerce.number().int().positive().optional(),
    WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
    CLOUDINARY_API_KEY: z.string().trim().optional(),
    CLOUDINARY_API_SECRET: z.string().trim().optional(),
    SEED_ADMIN_NAME: z.string().trim().min(2).optional(),
    SEED_ADMIN_EMAIL: z.string().trim().email().optional(),
    SEED_ADMIN_PASSWORD: z.string().min(8).optional(),
  })
  .superRefine((data, ctx) => {
    const origins = parseOriginsList(data.CLIENT_URL);
    if (origins.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CLIENT_URL'],
        message: 'CLIENT_URL must contain at least one origin URL',
      });
    }

    for (const origin of origins) {
      if (origin === '*') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLIENT_URL'],
          message: 'CLIENT_URL cannot contain wildcard "*"',
        });
        continue;
      }
      try {
        const parsed = new URL(origin);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error('Invalid protocol');
        }
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLIENT_URL'],
          message: `Invalid origin URL in CLIENT_URL: "${origin}"`,
        });
      }
    }

    if (data.NODE_ENV === 'production') {
      const allowInsecureLocal = data.ALLOW_INSECURE_LOCAL === 'true';

      if (!data.COOKIE_MODE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['COOKIE_MODE'],
          message: 'COOKIE_MODE ("proxy" or "cross-site") must be explicitly set in production',
        });
      }

      if (data.STORAGE_PROVIDER === STORAGE_PROVIDERS.MEMORY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['STORAGE_PROVIDER'],
          message: 'In production, STORAGE_PROVIDER="memory" is not allowed',
        });
      }

      if (
        data.JWT_SECRET.length < 32 ||
        PLACEHOLDER_SECRETS.has(data.JWT_SECRET)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message:
            'In production, JWT_SECRET must be at least 32 characters and not a default placeholder',
        });
      }

      if (data.AUTH_RATE_LIMIT_MAX > 20) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AUTH_RATE_LIMIT_MAX'],
          message: 'In production, AUTH_RATE_LIMIT_MAX cannot exceed 20',
        });
      }

      if (
        PLACEHOLDER_DB_TOKENS.some((token) =>
          data.MONGODB_URI.includes(token)
        ) ||
        !/^mongodb(\+srv)?:\/\//.test(data.MONGODB_URI)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message:
            'In production, MONGODB_URI must be a real mongodb:// or mongodb+srv:// URI',
        });
      }

      if (!allowInsecureLocal) {
        for (const origin of origins) {
          try {
            const parsed = new URL(origin);
            if (parsed.protocol !== 'https:') {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['CLIENT_URL'],
                message: `In production, all CLIENT_URL origins must use https:// (got "${origin}")`,
              });
            }
          } catch {
            // Already reported above
          }
        }
      }
    }
  });

/**
 * Pure parser exported for unit testing production env guards without process exit.
 */
export const parseEnvConfig = (rawEnv) => {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    return { ok: false, issues };
  }

  const data = parsed.data;
  const isProd = data.NODE_ENV === 'production';
  const isDev = data.NODE_ENV === 'development';
  const clientOrigins = parseOriginsList(data.CLIENT_URL);

  const config = Object.freeze({
    port: data.PORT,
    nodeEnv: data.NODE_ENV,
    isDev,
    isProd,
    isTest: data.NODE_ENV === 'test',
    mongodbUri: data.MONGODB_URI,
    clientUrl: clientOrigins[0],
    clientOrigins: Object.freeze(clientOrigins),
    jwtSecret: data.JWT_SECRET,
    jwtExpiresIn: data.JWT_EXPIRES_IN,
    cookieMode: data.COOKIE_MODE || COOKIE_MODES.PROXY,
    trustProxy: data.TRUST_PROXY ?? (isProd ? 1 : 0),
    allowInsecureLocal: data.ALLOW_INSECURE_LOCAL === 'true',
    confirmReset: data.CONFIRM_RESET === 'yes',
    confirmMigrate: data.CONFIRM_MIGRATE === 'yes',
    storageProvider:
      data.STORAGE_PROVIDER ||
      (data.CLOUDINARY_CLOUD_NAME &&
      data.CLOUDINARY_API_KEY &&
      data.CLOUDINARY_API_SECRET
        ? STORAGE_PROVIDERS.CLOUDINARY
        : STORAGE_PROVIDERS.NONE),
    tz: data.TZ,
    aladhanBaseUrl: data.ALADHAN_BASE_URL.replace(/\/+$/, ''),
    prayerCalcTimeoutMs: data.PRAYER_CALC_TIMEOUT_MS,
    authRateLimitMax: data.AUTH_RATE_LIMIT_MAX,
    uploadRateLimitMax: data.UPLOAD_RATE_LIMIT_MAX,
    apiRateLimitMax: data.API_RATE_LIMIT_MAX ?? (isProd ? 100 : 1000),
    publicRateLimitMax: data.PUBLIC_RATE_LIMIT_MAX ?? (isProd ? 300 : 1500),
    writeRateLimitMax: data.WRITE_RATE_LIMIT_MAX ?? (isProd ? 60 : 500),
    cloudinary: Object.freeze({
      cloudName: data.CLOUDINARY_CLOUD_NAME || '',
      apiKey: data.CLOUDINARY_API_KEY || '',
      apiSecret: data.CLOUDINARY_API_SECRET || '',
      isConfigured: Boolean(
        data.CLOUDINARY_CLOUD_NAME &&
          data.CLOUDINARY_API_KEY &&
          data.CLOUDINARY_API_SECRET
      ),
    }),
    seedAdmin: Object.freeze({
      name: data.SEED_ADMIN_NAME,
      email: data.SEED_ADMIN_EMAIL,
      password: data.SEED_ADMIN_PASSWORD,
    }),
  });

  return { ok: true, config };
};

const result = parseEnvConfig(process.env);
if (!result.ok) {
  console.error(`Invalid or missing environment variables:\n${result.issues}`);
  process.exit(1);
}

/**
 * Validated, immutable application configuration.
 * Use this module instead of accessing process.env directly.
 */
const env = result.config;

export default env;
