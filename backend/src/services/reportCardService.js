import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { notFound } from '../utils/httpError.js';

export const REPORT_DIR = path.join(env.uploadDir, 'report-cards');
fs.mkdirSync(REPORT_DIR, { recursive: true });

/** Escala nacional de desempeño (Decreto 1290 de 2009), escala 1.0 – 5.0. */
export function performance(score) {
  if (score === null || score === undefined) return 'Sin nota';
  if (score >= 4.6) return 'Superior';
  if (score >= 4.0) return 'Alto';
  if (score >= 3.0) return 'Básico';
  return 'Bajo';
}

async function settingsMap() {
  const { rows } = await query('SELECT setting_key, setting_value FROM settings');
  return Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
}

/** Construye la instantánea de datos con la que se emite el boletín. */
export async function buildReportContent(studentId, period, year) {
  const { rows: st } = await query(
    `SELECT s.id, s.code, s.identification, u.full_name, c.code AS course_code, c.id AS course_id, tu.full_name AS tutor_name
       FROM students s JOIN users u ON u.id = s.user_id
       LEFT JOIN courses c ON c.id = s.course_id
       LEFT JOIN teachers t ON t.id = c.tutor_teacher_id LEFT JOIN users tu ON tu.id = t.user_id
      WHERE s.id = $1`,
    [studentId],
  );
  if (!st[0]) throw notFound('Estudiante no encontrado.');
  const student = st[0];

  const [grades, attendance, observations, settings] = await Promise.all([
    query(
      `SELECT s.name AS subject_name, g.score, g.comments, u.full_name AS teacher_name
         FROM grades g JOIN subjects s ON s.id = g.subject_id
         LEFT JOIN teachers t ON t.id = g.teacher_id LEFT JOIN users u ON u.id = t.user_id
        WHERE g.student_id = $1 AND g.period = $2 AND g.year = $3
        ORDER BY s.name`,
      [studentId, period, year],
    ),
    query(
      `SELECT status, COUNT(*) AS n FROM attendance
        WHERE student_id = $1 AND EXTRACT(YEAR FROM date) = $2 GROUP BY status`,
      [studentId, year],
    ),
    query(
      `SELECT o.date, o.type, o.text, u.full_name AS author_name
         FROM observations o LEFT JOIN users u ON u.id = o.author_user_id
        WHERE o.student_id = $1 AND ((o.period = $2 AND o.year = $3) OR (o.period IS NULL AND EXTRACT(YEAR FROM o.date) = $3))
        ORDER BY o.date`,
      [studentId, period, year],
    ),
    settingsMap(),
  ]);

  const subjects = grades.rows.map((g) => ({
    subjectName: g.subject_name,
    teacherName: g.teacher_name,
    score: g.score,
    performance: performance(g.score),
    comments: g.comments,
  }));
  const average = subjects.length ? Math.round((subjects.reduce((s, g) => s + g.score, 0) / subjects.length) * 100) / 100 : null;
  const att = { presente: 0, ausente: 0, tarde: 0, excusa: 0 };
  for (const a of attendance.rows) att[a.status] = a.n;
  const totalAtt = Object.values(att).reduce((s, n) => s + n, 0);

  return {
    institution: {
      name: settings.institution_name || 'Instituto Educativo Nuevo Horizonte',
      shortName: settings.institution_short || 'Instituto Educativo Nuevo Horizonte',
      slogan: settings.slogan || '',
      address: settings.address || '',
    },
    student: {
      id: student.id,
      code: student.code,
      fullName: student.full_name,
      identification: student.identification,
      courseCode: student.course_code,
      tutorName: student.tutor_name,
    },
    period,
    year,
    generatedAt: new Date().toISOString(),
    subjects,
    average,
    averagePerformance: performance(average),
    attendance: {
      ...att,
      total: totalAtt,
      percentage: totalAtt ? Math.round(((att.presente + att.tarde + att.excusa) / totalAtt) * 1000) / 10 : null,
    },
    observations: observations.rows.map((o) => ({ date: o.date, type: o.type, text: o.text, authorName: o.author_name })),
  };
}

/** Dibuja el boletín en PDF (pdfkit) y lo guarda en uploads/report-cards. */
export function renderReportPdf(content) {
  const storedName = `${crypto.randomUUID()}.pdf`;
  const filePath = path.join(REPORT_DIR, storedName);
  const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `Boletín ${content.student.fullName} P${content.period}-${content.year}` } });
  const stream = fs.createWriteStream(filePath);
  doc.pipe(stream);

  const ink = '#1d1d1f';
  const steel = '#6e6e73';
  const yellow = '#f5c400';
  const blue = '#0071e3';
  const pageW = doc.page.width - 96;

  // Encabezado institucional
  doc.rect(0, 0, doc.page.width, 8).fill(yellow);
  doc.roundedRect(48, 34, 46, 46, 10).fill(ink);
  doc.fillColor(yellow).font('Helvetica-Bold').fontSize(18).text('SJ', 48, 48, { width: 46, align: 'center' });
  doc.fillColor(ink).font('Helvetica-Bold').fontSize(15).text(content.institution.name, 108, 36, { width: pageW - 60 });
  doc.font('Helvetica-Oblique').fontSize(9.5).fillColor(steel).text(`"${content.institution.slogan}"`, 108, doc.y + 2);
  doc.font('Helvetica').text(content.institution.address, 108, doc.y + 1);

  doc.moveDown(1.6);
  doc.font('Helvetica-Bold').fontSize(13).fillColor(blue)
    .text(`BOLETÍN ACADÉMICO — PERIODO ${content.period} · ${content.year}`, 48, doc.y, { width: pageW, align: 'center' });

  // Datos del estudiante
  const infoTop = doc.y + 12;
  doc.roundedRect(48, infoTop, pageW, 64, 10).fill('#f5f5f7');
  const field = (label, value, x, y) => {
    doc.font('Helvetica').fontSize(8).fillColor(steel).text(label.toUpperCase(), x, y);
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(ink).text(value || '—', x, y + 11, { width: 230 });
  };
  field('Estudiante', content.student.fullName, 62, infoTop + 10);
  field('Identificación', content.student.identification, 320, infoTop + 10);
  field('Curso', content.student.courseCode, 62, infoTop + 36);
  field('Director de grupo', content.student.tutorName, 320, infoTop + 36);
  doc.y = infoTop + 80;

  // Tabla de calificaciones
  const cols = [
    { label: 'Asignatura', w: 150 },
    { label: 'Docente', w: 140 },
    { label: 'Nota', w: 45, align: 'center' },
    { label: 'Desempeño', w: 70, align: 'center' },
    { label: 'Observación', w: pageW - 405 },
  ];
  const drawRow = (cells, { header = false, fill = null } = {}) => {
    const y = doc.y;
    const heights = cells.map((c, i) => doc.font(header ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.8).heightOfString(String(c ?? '—'), { width: cols[i].w - 10 }));
    const h = Math.max(...heights) + 10;
    if (y + h > doc.page.height - 90) {
      doc.addPage();
      return drawRow(cells, { header, fill });
    }
    if (fill) doc.rect(48, y, pageW, h).fill(fill);
    let x = 48;
    cells.forEach((c, i) => {
      doc.font(header ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.8).fillColor(header ? '#ffffff' : ink)
        .text(String(c ?? '—'), x + 5, y + 5, { width: cols[i].w - 10, align: cols[i].align || 'left' });
      x += cols[i].w;
    });
    doc.y = y + h;
    doc.moveTo(48, doc.y).lineTo(48 + pageW, doc.y).lineWidth(0.4).strokeColor('#d2d2d7').stroke();
    return h;
  };
  drawRow(cols.map((c) => c.label), { header: true, fill: ink });
  if (!content.subjects.length) {
    drawRow(['Sin calificaciones registradas para este periodo', '', '', '', '']);
  }
  content.subjects.forEach((s, i) => {
    drawRow([s.subjectName, s.teacherName, s.score?.toFixed(1), s.performance, s.comments], { fill: i % 2 ? '#fafafa' : null });
  });

  // Resumen
  doc.moveDown(1);
  const sumTop = doc.y;
  const box = (label, value, x, w) => {
    doc.roundedRect(x, sumTop, w, 50, 10).fill('#f5f5f7');
    doc.font('Helvetica').fontSize(8).fillColor(steel).text(label.toUpperCase(), x + 10, sumTop + 9, { width: w - 20 });
    doc.font('Helvetica-Bold').fontSize(14).fillColor(ink).text(value, x + 10, sumTop + 24, { width: w - 20 });
  };
  const w3 = (pageW - 20) / 3;
  box('Promedio del periodo', content.average !== null ? `${content.average.toFixed(2)} · ${content.averagePerformance}` : '—', 48, w3);
  const a = content.attendance;
  box('Asistencia del año', a.percentage !== null ? `${a.percentage}%` : 'Sin registros', 58 + w3, w3);
  box('Inasistencias / tardanzas', `${a.ausente} / ${a.tarde}`, 68 + w3 * 2, w3);
  doc.y = sumTop + 66;

  // Observaciones
  doc.font('Helvetica-Bold').fontSize(11).fillColor(ink).text('Observaciones', 48, doc.y);
  doc.moveDown(0.3);
  if (!content.observations.length) {
    doc.font('Helvetica').fontSize(9).fillColor(steel).text('Sin observaciones registradas.');
  }
  for (const o of content.observations) {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(steel).text(`${o.date} · ${o.type}${o.authorName ? ` · ${o.authorName}` : ''}`);
    doc.font('Helvetica').fontSize(9.5).fillColor(ink).text(o.text, { width: pageW });
    doc.moveDown(0.4);
  }

  // Firmas
  if (doc.y > doc.page.height - 160) doc.addPage();
  const signY = doc.page.height - 130;
  doc.moveTo(78, signY).lineTo(258, signY).strokeColor(ink).lineWidth(0.6).stroke();
  doc.moveTo(338, signY).lineTo(518, signY).stroke();
  doc.font('Helvetica').fontSize(9).fillColor(ink)
    .text('Director(a) de grupo', 78, signY + 6, { width: 180, align: 'center' })
    .text('Coordinación académica', 338, signY + 6, { width: 180, align: 'center' });

  doc.font('Helvetica').fontSize(7.5).fillColor(steel).text(
    `Generado el ${new Date(content.generatedAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' })} · Código del estudiante: ${content.student.code} · Escala: Superior 4.6–5.0, Alto 4.0–4.5, Básico 3.0–3.9, Bajo 1.0–2.9`,
    48, doc.page.height - 70, { width: pageW, align: 'center' },
  );

  doc.end();
  return new Promise((resolve, reject) => {
    stream.on('finish', async () => {
      const { size } = await fsp.stat(filePath);
      resolve({ storedName, size, filePath });
    });
    stream.on('error', reject);
  });
}

export async function removeStoredFile(storedName) {
  try {
    await fsp.unlink(path.join(REPORT_DIR, path.basename(storedName)));
  } catch {
    // el archivo ya no existe: no es un error para el usuario
  }
}
