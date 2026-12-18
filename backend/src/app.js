import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import { operatorRoutes, studentRoutes, teacherRoutes } from './routes/peopleRoutes.js';
import { attendanceRoutes, courseRoutes, gradeRoutes, observationRoutes, subjectRoutes } from './routes/academicRoutes.js';
import scheduleRoutes from './routes/scheduleRoutes.js';
import rulesRoutes from './routes/rulesRoutes.js';
import reportCardRoutes from './routes/reportCardRoutes.js';
import {
  contactRoutes, dashboardRoutes, eventRoutes, logRoutes, meRoutes, newsRoutes, noticeRoutes, settingsRoutes,
} from './routes/contentRoutes.js';
import { pool } from './config/db.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cors({
    origin(origin, cb) {
      // Sin origen = herramientas como curl o el proxy de Vite.
      if (!origin || env.corsOrigins.includes(origin)) return cb(null, true);
      return cb(new Error(`Origen no permitido por CORS: ${origin}`));
    },
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'conectada' });
    } catch {
      res.status(503).json({ status: 'error', database: 'sin conexión' });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/teachers', teacherRoutes);
  app.use('/api/operators', operatorRoutes);
  app.use('/api/courses', courseRoutes);
  app.use('/api/subjects', subjectRoutes);
  app.use('/api/schedules', scheduleRoutes);
  app.use('/api/rules', rulesRoutes);
  app.use('/api/grades', gradeRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/observations', observationRoutes);
  app.use('/api/report-cards', reportCardRoutes);
  app.use('/api/news', newsRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/notices', noticeRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api/logs', logRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/me', meRoutes);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
