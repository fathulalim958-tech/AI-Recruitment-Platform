import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { getDb } from './db/pool.js';
import { errorHandler } from './middleware/errorHandler.js';
import apiRoutes from './routes/index.js';

export async function createApp() {
  await getDb();
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: [env.CLIENT_ORIGIN, 'http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5174'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 150,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Terlalu banyak permintaan. Silakan tunggu sebentar.' },
      },
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use('/api', apiRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' },
    });
  });

  app.use(errorHandler);
  return app;
}

const isMain = process.argv[1] && process.argv[1].endsWith('index.js');
if (isMain) {
  const app = await createApp();
  app.listen(env.PORT, () => {
    console.log(`[DevInterview AI 2.0 Server] Running on http://localhost:${env.PORT}`);
    console.log(`[DevInterview AI 2.0 Server] Groq AI configured: ${env.HAS_GROQ_KEY ? 'YES' : 'NO (fallback mode active)'}`);
  });
}
