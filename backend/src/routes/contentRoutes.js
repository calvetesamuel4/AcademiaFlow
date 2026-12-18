import { Router } from 'express';
import * as c from '../controllers/contentController.js';
import * as admin from '../controllers/adminController.js';
import * as me from '../controllers/meController.js';
import { authenticateUser, optionalAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const op = [authenticateUser, requireRole('operador')];

export const newsRoutes = Router();
newsRoutes.get('/', optionalAuth, h(c.listNews));
newsRoutes.get('/:id', h(c.getNews));
newsRoutes.post('/', ...op, validate(c.newsSchema), h(c.createNews));
newsRoutes.put('/:id', ...op, validate(c.newsSchema), h(c.updateNews));
newsRoutes.delete('/:id', ...op, h(c.deleteNews));

export const eventRoutes = Router();
eventRoutes.get('/', h(c.listEvents));
eventRoutes.post('/', ...op, validate(c.eventSchema), h(c.createEvent));
eventRoutes.put('/:id', ...op, validate(c.eventSchema), h(c.updateEvent));
eventRoutes.delete('/:id', ...op, h(c.deleteEvent));

export const noticeRoutes = Router();
noticeRoutes.get('/', optionalAuth, h(c.listNotices));
noticeRoutes.post('/', ...op, validate(c.noticeSchema), h(c.createNotice));
noticeRoutes.put('/:id', ...op, validate(c.noticeSchema), h(c.updateNotice));
noticeRoutes.delete('/:id', ...op, h(c.deleteNotice));

export const settingsRoutes = Router();
settingsRoutes.get('/', optionalAuth, h(c.getSettings));
settingsRoutes.put('/', ...op, validate(c.settingsSchema), h(c.updateSettings));

export const contactRoutes = Router();
contactRoutes.post('/', validate(c.contactSchema), h(c.createContact));
contactRoutes.get('/', ...op, h(c.listContact));
contactRoutes.patch('/:id', ...op, h(c.markContact));

export const logRoutes = Router();
logRoutes.get('/', ...op, h(admin.listLogs));

export const dashboardRoutes = Router();
dashboardRoutes.get('/operator', ...op, h(admin.operatorDashboard));

export const meRoutes = Router();
meRoutes.use(authenticateUser);
meRoutes.get('/student', requireRole('estudiante'), h(me.studentOverview));
meRoutes.get('/teacher', requireRole('profesor'), h(me.teacherOverview));
