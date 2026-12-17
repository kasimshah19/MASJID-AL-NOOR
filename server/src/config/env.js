import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive(),
  NODE_ENV: z.enum(['development', 'production', 'test']),
  MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
  CLIENT_URL: z.string().trim().url('CLIENT_URL must be a valid URL'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().trim().min(1, 'JWT_EXPIRES_IN is required'),
  TZ: z.string().trim().min(1).default('Asia/Kolkata'),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  UPLOAD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
  CLOUDINARY_API_KEY: z.string().trim().optional(),
  CLOUDINARY_API_SECRET: z.string().trim().optional(),
  SEED_ADMIN_NAME: z.string().trim().min(2).optional(),
  SEED_ADMIN_EMAIL: z.string().trim().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().min(8).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');
  console.error(`Invalid or missing environment variables:\n${issues}`);
  process.exit(1);
}

const data = parsed.data;

/**
 * Validated, immutable application configuration.
 * Use this module instead of accessing process.env directly.
 */
const env = Object.freeze({
  port: data.PORT,
  nodeEnv: data.NODE_ENV,
  isDev: data.NODE_ENV === 'development',
  isProd: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  mongodbUri: data.MONGODB_URI,
  clientUrl: data.CLIENT_URL,
  jwtSecret: data.JWT_SECRET,
  jwtExpiresIn: data.JWT_EXPIRES_IN,
  tz: data.TZ,
  authRateLimitMax: data.AUTH_RATE_LIMIT_MAX,
  uploadRateLimitMax: data.UPLOAD_RATE_LIMIT_MAX,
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

export default env;
