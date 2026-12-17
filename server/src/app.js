import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';

import env from './config/env.js';
import routes from './routes/index.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

// Security headers
app.use(helmet());

// CORS configuration allowing frontend origin with credentials
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);

// Request body and cookie parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// HTTP request logging in development only
if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// Mount all API routes under /api
app.use('/api', routes);

// Handle unmatched routes and centralized errors
app.use(notFound);
app.use(errorHandler);

export default app;
