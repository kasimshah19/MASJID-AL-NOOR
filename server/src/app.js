import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import morgan from 'morgan';

import env from './config/env.js';
import { COOKIE_MODES } from './config/constants.js';
import requestId from './middleware/requestId.js';
import { requireJsonContentType, sanitizeInput } from './middleware/sanitize.js';
import { generalApiLimiter } from './middleware/rateLimiters.js';
import routes from './routes/index.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

// 1. Proxy trust (configurable via TRUST_PROXY so req.ip matches real client IP behind Render/Vercel)
app.set('trust proxy', env.trustProxy);

// 2. Hide Express server signature
app.disable('x-powered-by');

// 3. Correlated request ID header (X-Request-Id)
app.use(requestId);

// 4. Explicit API security headers (strict default-src 'none' CSP; HSTS enabled in production)
// Use cross-origin resource policy only when COOKIE_MODE="cross-site" calls API directly from another origin;
// in recommended "proxy" mode (Vercel /api rewrites), same-site tightens cross-site embedding surface.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts: env.isProd
      ? { maxAge: 31536000, includeSubDomains: true }
      : false,
    referrerPolicy: { policy: 'no-referrer' },
    crossOriginResourcePolicy: {
      policy:
        env.cookieMode === COOKIE_MODES.CROSS_SITE ? 'cross-origin' : 'same-site',
    },
    noSniff: true,
    frameguard: { action: 'deny' },
  })
);

// 5. Strict CORS allowlist (exact origin matches from comma-separated CLIENT_URL, no wildcards)
const allowedOriginsSet = new Set(env.clientOrigins);

app.use(
  cors({
    origin(origin, callback) {
      // Requests without an Origin header (curl, server-to-server, health checks) are allowed
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOriginsSet.has(origin)) {
        return callback(null, origin);
      }
      // Omit CORS allow headers quietly for non-listed origins without triggering 500
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Request-Id'],
    maxAge: 600,
  })
);

// 6. Gzip/deflate response compression
app.use(compression());

// 7. Body parsers + strict JSON Content-Type guard (reject non-JSON payloads with 415)
app.use(requireJsonContentType);
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// 8. Cookie parser
app.use(cookieParser());

// 9. Express 5-safe input sanitization (NoSQL operators + prototype-pollution key rejection)
app.use(sanitizeInput);

// 10. HTTP request logging (morgan combined never logs cookies, authorization headers, or request bodies)
if (env.isProd) {
  app.use(morgan('combined'));
} else if (env.isDev) {
  app.use(morgan('dev'));
}

// 11. General /api rate limiter (tiered sub-limiters sit inside individual route modules)
app.use('/api', generalApiLimiter, routes);

// 12. 404 & centralized error handler
app.use(notFound);
app.use(errorHandler);

export default app;
