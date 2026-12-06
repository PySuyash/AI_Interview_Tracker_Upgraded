import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import resumeRoutes from './routes/resumes.js';
import interviewRoutes from './routes/interviews.js';
import aiRoutes from './routes/ai.js';
import workspaceRoutes from './routes/workspace.js';
import adminRoutes from './routes/admin.js';
import { errorHandler } from './middleware/errorHandler.js';
import { getIntegrationStatus } from './config/runtimeMode.js';

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...(process.env.APP_URL ? [process.env.APP_URL] : []),
    ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL] : []),
  ]);

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please wait a few minutes.' },
  });

  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'AI rate limit reached. Please pause briefly before sending more AI requests.' },
  });

  app.get('/api/health', (_req, res) => {
    const integration = getIntegrationStatus();
    res.json({
      ok: true,
      service: 'ai-interview-tracker-api',
      supabaseConfigured: integration.supabaseConfigured,
      geminiConfigured: integration.geminiConfigured,
      liveReady: integration.liveReady,
    });
  });

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/resumes', resumeRoutes);
  app.use('/api/interviews', aiLimiter, interviewRoutes);
  app.use('/api/ai', aiLimiter, aiRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', workspaceRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);

  return app;
}
