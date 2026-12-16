import express from 'express';
import cors from 'cors';

import authRoutes from './routes/auth.routes.js';
import organisationsRoutes from './routes/organisations.routes.js';
import mastersRoutes from './routes/masters.routes.js';
import usersRoutes from './routes/users.routes.js';
import lrsRoutes from './routes/lrs.routes.js';
import challansRoutes from './routes/challans.routes.js';
import billsRoutes from './routes/bills.routes.js';
import vouchersRoutes from './routes/vouchers.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import aiRoutes from './routes/ai.routes.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'easycargo-backend',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/organisations', organisationsRoutes);
app.use('/api/masters', mastersRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/lrs', lrsRoutes);
app.use('/api/challans', challansRoutes);
app.use('/api/bills', billsRoutes);
app.use('/api/vouchers', vouchersRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/ai', aiRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((err, _req, res, _next) => {
  const status = Number(err.status || 500);
  const message = err.message || 'Internal server error';
  if (status >= 500) {
    console.error('[Server Error]', err);
  }
  res.status(status).json({ error: message });
});

export default app;
