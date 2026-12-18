import { query } from '../config/db.js';

/** Registro de acciones (sección 28), con filtros y paginación. */
export async function listLogs(req, res) {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 50, 10), 200);
  const params = [];
  const where = [];
  if (req.query.action) {
    params.push(String(req.query.action));
    where.push(`action = $${params.length}`);
  }
  if (req.query.search) {
    params.push(`%${req.query.search}%`);
    where.push(`(description LIKE $${params.length} OR user_email LIKE $${params.length})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [{ rows }, count, actions] = await Promise.all([
    query(`SELECT * FROM logs ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`, params),
    query(`SELECT COUNT(*) AS n FROM logs ${whereSql}`, params),
    query('SELECT DISTINCT action FROM logs ORDER BY action'),
  ]);
  res.json({
    items: rows.map((l) => ({
      id: l.id, userEmail: l.user_email, role: l.role, action: l.action, entity: l.entity, entityId: l.entity_id,
      description: l.description, ip: l.ip, createdAt: l.created_at,
    })),
    total: count.rows[0].n,
    page,
    pageSize,
    actions: actions.rows.map((a) => a.action),
  });
}

/** Indicadores del dashboard del operador. */
export async function operatorDashboard(_req, res) {
  const { rows } = await query(`
    SELECT
      (SELECT COUNT(*) FROM students) AS students,
      (SELECT COUNT(*) FROM teachers) AS teachers,
      (SELECT COUNT(*) FROM operators) AS operators,
      (SELECT COUNT(*) FROM courses WHERE active) AS courses,
      (SELECT COUNT(*) FROM news) AS news,
      (SELECT COUNT(*) FROM events) AS events,
      (SELECT COUNT(*) FROM report_cards) AS report_cards,
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(DISTINCT course_id) FROM schedules) AS courses_with_schedule,
      (SELECT COUNT(*) FROM schedule_conflicts WHERE NOT resolved AND blocked) AS open_conflicts,
      (SELECT COUNT(*) FROM contact_messages WHERE NOT is_read) AS unread_messages`);
  const [recentLogs, upcoming] = await Promise.all([
    query('SELECT id, action, description, user_email, created_at FROM logs ORDER BY created_at DESC LIMIT 8'),
    query('SELECT id, name, date, time_label, location FROM events WHERE date >= CURRENT_DATE ORDER BY date LIMIT 4'),
  ]);
  const s = rows[0];
  res.json({
    stats: {
      students: s.students, teachers: s.teachers, operators: s.operators, courses: s.courses, news: s.news,
      events: s.events, reportCards: s.report_cards, users: s.users, coursesWithSchedule: s.courses_with_schedule,
      openConflicts: s.open_conflicts, unreadMessages: s.unread_messages,
    },
    recentLogs: recentLogs.rows.map((l) => ({ id: l.id, action: l.action, description: l.description, userEmail: l.user_email, createdAt: l.created_at })),
    upcomingEvents: upcoming.rows.map((e) => ({ id: e.id, name: e.name, date: e.date, timeLabel: e.time_label, location: e.location })),
  });
}
