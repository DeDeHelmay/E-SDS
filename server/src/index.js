import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { seedIfEmpty } from './seed/seedData.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import chemicalRoutes from './routes/chemicals.js';
import sdsRoutes from './routes/sds.js';
import qrRoutes from './routes/qr.js';
import riskRoutes from './routes/risks.js';
import hygieneRoutes from './routes/hygiene.js';
import ppeRoutes from './routes/ppe.js';
import reportRoutes from './routes/reports.js';
import adminRoutes from './routes/admin.js';

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: env.clientOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  })
);
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'e-sds-api', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/chemicals', chemicalRoutes);
app.use('/api/sds', sdsRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/risks', riskRoutes);
app.use('/api/hygiene', hygieneRoutes);
app.use('/api/ppe', ppeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

async function bootstrap() {
  const { usingMemory } = await connectDB();
  if (env.autoSeedEmpty || usingMemory) {
    await seedIfEmpty();
  }

  const server = app.listen(env.port, () => {
    console.log(`[API] E-SDS Server running at http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    console.log('\n[API] Shutting down gracefully...');
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[BOOT ERROR]', err);
  process.exit(1);
});
