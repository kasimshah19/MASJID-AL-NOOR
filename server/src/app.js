import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';

import env from './config/env.js';
import routes from './routes/index.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

// Trust reverse proxy (e.g., Render) in production so secure cookies work
if (env.isProd) {
  app.set('trust proxy', 1);
}

// Hide framework signature
app.disable('x-powered-by');

// Security headers
app.use(helmet());

// Restrict CORS to configured client origin
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);

// General API rate limiter: 100 requests per 15 minutes per IP in production (higher in dev for multi-viewport suites)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isProd ? 100 : 500,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});

// Request body and cookie parsers (10kb limit on JSON payloads)
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// HTTP request logging in development only
if (env.isDev) {
  app.use(morgan('dev'));
}

// Mount rate-limited API routes under /api
app.use('/api', apiLimiter, routes);

// Handle unmatched routes and centralized errors
app.use(notFound);
app.use(errorHandler);

export default app;
