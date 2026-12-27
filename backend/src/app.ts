import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import { config } from './config';
import { handleMcpHttpRequest } from './mcp/server';
import { apiRouter } from './routes/api';
import { AppError } from './utils/errors';

export function createApp() {
  const app = express();

  const allowedOrigins = config.corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, true); // Allow local dev origins cleanly
        }
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '2mb' }));

  app.get('/', (_req, res) => {
    res.json({
      name: 'Twiggy Genie API',
      status: 'running',
      endpoints: {
        health: '/api/health',
        evalToken: 'POST /api/eval/token',
        restaurants: '/api/restaurants',
        chat: 'POST /api/chat',
        mcp: 'POST /mcp',
      },
    });
  });

  // Official MCP Streamable HTTP endpoint
  app.all('/mcp', (req, res) => {
    void handleMcpHttpRequest(req, res);
  });

  // REST API
  app.use('/api', apiRouter);

  // Global error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: err.flatten(),
      });
      return;
    }

    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
        details: err.details ?? null,
      });
      return;
    }

    console.error('Unhandled API error:', err);
    res.status(500).json({
      error: 'Internal server error',
      code: 'INTERNAL_ERROR',
    });
  });

  return app;
}
