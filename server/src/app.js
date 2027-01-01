import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import makeupRoutes from './routes/makeupRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import payrollRoutes from './routes/payrollRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '../../client/dist');

export function createApp() {
  const app = express();

  if (env.IS_PROD) {
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    const dbStateMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };
    res.json({
      status: 'ok',
      service: 'AgentTrack API',
      environment: env.NODE_ENV,
      timezone: env.APP_TIMEZONE,
      database: dbStateMap[mongoose.connection.readyState] || 'unknown',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/agents', agentRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/makeups', makeupRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/payroll', payrollRoutes);

  // Return JSON 404 for unknown API paths so they never fall through to React's index.html
  app.use('/api', (_req, res) => {
    res.status(404).json({
      message: 'API route not found',
      errors: [],
    });
  });

  // Serve built React app in production (or locally after running `npm run build`)
  const indexHtmlPath = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(express.static(clientDistDir));
    // Express 5 requires named wildcard syntax instead of '*'
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(indexHtmlPath);
    });
  }

  // Centralized error handler — one consistent error shape across the API
  app.use((err, _req, res, _next) => {
    if (err.code === 11000) {
      const duplicateField = Object.keys(err.keyPattern || {})[0] || 'record';
      return res.status(409).json({
        message: `Duplicate ${duplicateField} already exists`,
        errors: [],
      });
    }

    if (err.name === 'CastError') {
      return res.status(400).json({
        message: 'Invalid identifier format',
        errors: [],
      });
    }

    if (err.name === 'ValidationError') {
      const errors = Object.values(err.errors || {}).map((e) => ({
        field: e.path,
        message: e.message,
      }));
      return res.status(400).json({
        message: errors[0]?.message || 'Validation failed',
        errors,
      });
    }

    const status = err.status || err.statusCode || 500;
    const message = status >= 500 ? 'Internal server error' : err.message;

    if (status >= 500 && !env.IS_TEST) {
      console.error(err);
    }

    return res.status(status).json({
      message,
      errors: err.errors || [],
    });
  });

  return app;
}
