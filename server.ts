import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DAYS_OF_WEEK,
  DEPARTMENTS,
  PERIOD_SLOTS,
  SECTIONS,
  type Department,
  type PortalUser,
  type Section,
} from './src/types/portal.ts';
import {
  authenticateUser,
  bulkSaveAttendance,
  createCertificate,
  deleteCertificate,
  deleteTimetableSlot,
  getCertificateById,
  getUserByRegNo,
  listAttendanceRecords,
  listCertificates,
  listExamMarks,
  listStudents,
  listTimetableSlots,
  upsertExamMark,
  upsertTimetableSlot,
} from './server/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(process.env.APP_URL || 'nec-academic-portal-session-key')
    .digest('hex');

interface AuthenticatedRequest extends Request {
  portalUser?: PortalUser;
}

function signSessionToken(regNo: string): string {
  const payload = Buffer.from(
    JSON.stringify({ regNo, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      regNo?: string;
      exp?: number;
    };
    if (!parsed.regNo || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed.regNo;
  } catch {
    return null;
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === 'nec_session') {
      return decodeURIComponent(v.join('='));
    }
  }
  return null;
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const regNo = verifySessionToken(token);
  if (!regNo) {
    res.status(401).json({ error: 'Session expired or invalid' });
    return;
  }
  const user = await getUserByRegNo(regNo);
  if (!user) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  req.portalUser = user;
  next();
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.portalUser || req.portalUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required' });
    return;
  }
  next();
}

const VALID_DEPARTMENTS = new Set(DEPARTMENTS.map((d) => d.code));
const VALID_SECTIONS = new Set(SECTIONS);
const VALID_DAYS = new Set(DAYS_OF_WEEK);
const VALID_PERIODS = new Set(PERIOD_SLOTS);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { regNo, password } = req.body as { regNo?: string; password?: string };
      if (!regNo || !password) {
        res.status(400).json({ error: 'Registration number and password are required.' });
        return;
      }
      const user = await authenticateUser(regNo, password);
      if (!user) {
        res.status(401).json({ error: 'Invalid registration number or password.' });
        return;
      }
      const token = signSessionToken(user.regNo);
      const isHttps = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https';
      res.cookie('nec_session', token, {
        httpOnly: true,
        sameSite: isHttps ? 'none' : 'lax',
        secure: isHttps,
        maxAge: 1000 * 60 * 60 * 24 * 7,
        path: '/',
      });
      res.json({ user, token });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Unable to verify credentials right now.' });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const isHttps = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https';
    res.clearCookie('nec_session', {
      httpOnly: true,
      sameSite: isHttps ? 'none' : 'lax',
      secure: isHttps,
      path: '/',
    });
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.portalUser });
  });

  app.get(
    '/api/students',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const department = req.query.department as Department | undefined;
        const section = req.query.section as Section | undefined;
        if (department && !VALID_DEPARTMENTS.has(department)) {
          res.status(400).json({ error: 'Invalid department' });
          return;
        }
        if (section && !VALID_SECTIONS.has(section)) {
          res.status(400).json({ error: 'Invalid section' });
          return;
        }
        const students = await listStudents({ department, section });
        res.json({ students });
      } catch (error) {
        console.error('Students fetch error:', error);
        res.status(500).json({ error: 'Failed to load student roster.' });
      }
    }
  );

  app.get('/api/timetable', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const department = (req.query.department as Department) || req.portalUser!.department;
      const section = (req.query.section as Section) || req.portalUser!.section || 'A';
      if (!VALID_DEPARTMENTS.has(department) || !VALID_SECTIONS.has(section)) {
        res.status(400).json({ error: 'Invalid department or section' });
        return;
      }
      const slots = await listTimetableSlots(department, section);
      res.json({ slots, department, section });
    } catch (error) {
      console.error('Timetable fetch error:', error);
      res.status(500).json({ error: 'Failed to load timetable.' });
    }
  });

  app.put(
    '/api/timetable',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const {
          department,
          section,
          day,
          period,
          subjectCode,
          subjectName,
          facultyName,
          room,
        } = req.body as {
          department?: Department;
          section?: Section;
          day?: (typeof DAYS_OF_WEEK)[number];
          period?: string;
          subjectCode?: string;
          subjectName?: string;
          facultyName?: string;
          room?: string;
        };

        if (
          !department ||
          !VALID_DEPARTMENTS.has(department) ||
          !section ||
          !VALID_SECTIONS.has(section) ||
          !day ||
          !VALID_DAYS.has(day) ||
          !period ||
          !VALID_PERIODS.has(period)
        ) {
          res.status(400).json({ error: 'Invalid timetable slot coordinates.' });
          return;
        }

        if (!subjectCode?.trim() || !subjectName?.trim() || !facultyName?.trim() || !room?.trim()) {
          res.status(400).json({
            error: 'Subject code, subject name, faculty name, and room are required.',
          });
          return;
        }

        const saved = await upsertTimetableSlot({
          department,
          section,
          day,
          period,
          subjectCode: subjectCode.trim().toUpperCase().slice(0, 20),
          subjectName: subjectName.trim().slice(0, 80),
          facultyName: facultyName.trim().slice(0, 80),
          room: room.trim().slice(0, 30),
          updatedBy: req.portalUser!.regNo,
        });
        res.json({ slot: saved });
      } catch (error) {
        console.error('Timetable save error:', error);
        res.status(500).json({ error: 'Failed to assign timetable slot.' });
      }
    }
  );

  app.delete(
    '/api/timetable',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const department = req.query.department as Department;
        const section = req.query.section as Section;
        const day = req.query.day as (typeof DAYS_OF_WEEK)[number];
        const period = req.query.period as string;
        if (
          !VALID_DEPARTMENTS.has(department) ||
          !VALID_SECTIONS.has(section) ||
          !VALID_DAYS.has(day) ||
          !VALID_PERIODS.has(period)
        ) {
          res.status(400).json({ error: 'Invalid timetable slot parameters.' });
          return;
        }
        await deleteTimetableSlot(department, section, day, period);
        res.json({ ok: true });
      } catch (error) {
        console.error('Timetable delete error:', error);
        res.status(500).json({ error: 'Failed to clear timetable slot.' });
      }
    }
  );

  app.get('/api/attendance', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.portalUser!;
      if (user.role === 'student') {
        const records = await listAttendanceRecords({ regNo: user.regNo });
        res.json({ records });
        return;
      }
      const department = req.query.department as Department | undefined;
      const section = req.query.section as Section | undefined;
      const date = req.query.date as string | undefined;
      const regNo = req.query.regNo as string | undefined;
      const records = await listAttendanceRecords({ department, section, date, regNo });
      res.json({ records });
    } catch (error) {
      console.error('Attendance fetch error:', error);
      res.status(500).json({ error: 'Failed to load attendance records.' });
    }
  });

  app.post(
    '/api/attendance/bulk',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const { department, section, date, subjectCode, subjectName, period, entries } =
          req.body as {
            department?: Department;
            section?: Section;
            date?: string;
            subjectCode?: string;
            subjectName?: string;
            period?: string;
            entries?: { regNo: string; studentName: string; status: 'Present' | 'Absent' }[];
          };

        if (
          !department ||
          !VALID_DEPARTMENTS.has(department) ||
          !section ||
          !VALID_SECTIONS.has(section) ||
          !date ||
          !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          !subjectCode?.trim() ||
          !subjectName?.trim() ||
          !period ||
          !VALID_PERIODS.has(period) ||
          !Array.isArray(entries) ||
          entries.length === 0
        ) {
          res.status(400).json({ error: 'Complete class, date, period, and roster entries required.' });
          return;
        }

        const saved = await bulkSaveAttendance(
          entries.map((entry) => ({
            regNo: entry.regNo.trim().toUpperCase(),
            studentName: entry.studentName.trim(),
            department,
            section,
            date,
            subjectCode: subjectCode.trim().toUpperCase().slice(0, 20),
            subjectName: subjectName.trim().slice(0, 80),
            period,
            status: entry.status === 'Absent' ? 'Absent' : 'Present',
            markedBy: req.portalUser!.regNo,
          }))
        );
        res.json({ records: saved });
      } catch (error) {
        console.error('Bulk attendance save error:', error);
        res.status(500).json({ error: 'Failed to save attendance.' });
      }
    }
  );

  app.get('/api/marks', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.portalUser!;
      if (user.role === 'student') {
        const marks = await listExamMarks({ regNo: user.regNo });
        res.json({ marks });
        return;
      }
      const department = req.query.department as Department | undefined;
      const section = req.query.section as Section | undefined;
      const semester = req.query.semester as string | undefined;
      const examType = req.query.examType as string | undefined;
      const regNo = req.query.regNo as string | undefined;
      const marks = await listExamMarks({ department, section, semester, examType, regNo });
      res.json({ marks });
    } catch (error) {
      console.error('Marks fetch error:', error);
      res.status(500).json({ error: 'Failed to load exam marks.' });
    }
  });

  app.post(
    '/api/marks',
    requireAuth,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const {
          regNo,
          semester,
          examType,
          subjectCode,
          subjectName,
          credits,
          internalMarks,
          externalMarks,
        } = req.body as {
          regNo?: string;
          semester?: string;
          examType?: string;
          subjectCode?: string;
          subjectName?: string;
          credits?: number;
          internalMarks?: number;
          externalMarks?: number;
        };

        if (!regNo || !semester || !examType || !subjectCode || !subjectName) {
          res.status(400).json({ error: 'All exam result fields are required.' });
          return;
        }
        const student = await getUserByRegNo(regNo);
        if (!student || student.role !== 'student') {
          res.status(404).json({ error: 'Student registration number not found.' });
          return;
        }
        const internal = Math.max(0, Math.min(30, Math.round(Number(internalMarks) || 0)));
        const external = Math.max(0, Math.min(70, Math.round(Number(externalMarks) || 0)));
        const creditVal = Math.max(1, Math.min(6, Math.round(Number(credits) || 3)));

        const mark = await upsertExamMark({
          regNo: student.regNo,
          studentName: student.name,
          department: student.department,
          section: student.section || 'A',
          semester: semester.trim().slice(0, 40),
          examType: examType.trim().slice(0, 40),
          subjectCode: subjectCode.trim().toUpperCase().slice(0, 20),
          subjectName: subjectName.trim().slice(0, 80),
          credits: creditVal,
          internalMarks: internal,
          externalMarks: external,
          publishedBy: req.portalUser!.regNo,
        });
        res.json({ mark });
      } catch (error) {
        console.error('Marks save error:', error);
        res.status(500).json({ error: 'Failed to publish exam result.' });
      }
    }
  );

  app.get('/api/certificates', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.portalUser!;
      if (user.role === 'student') {
        const certificates = await listCertificates({ regNo: user.regNo });
        res.json({ certificates });
        return;
      }
      const regNo = req.query.regNo as string | undefined;
      const department = req.query.department as Department | undefined;
      const certificates = await listCertificates({ regNo, department });
      res.json({ certificates });
    } catch (error) {
      console.error('Certificates fetch error:', error);
      res.status(500).json({ error: 'Failed to load certificates.' });
    }
  });

  app.post('/api/certificates', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.portalUser!;
      const {
        regNo,
        title,
        category,
        issuer,
        issueDate,
        credentialId,
        fileName,
        fileType,
        fileDataUrl,
      } = req.body as {
        regNo?: string;
        title?: string;
        category?:
          | 'Academic Memo'
          | 'Bonafide'
          | 'Internship'
          | 'Workshop'
          | 'Course Completion'
          | 'Merit';
        issuer?: string;
        issueDate?: string;
        credentialId?: string;
        fileName?: string;
        fileType?: string;
        fileDataUrl?: string;
      };

      const targetRegNo = user.role === 'admin' && regNo ? regNo.trim().toUpperCase() : user.regNo;
      if (user.role !== 'admin' && targetRegNo !== user.regNo) {
        res.status(403).json({ error: 'Students may only store certificates in their own vault.' });
        return;
      }

      const targetUser = await getUserByRegNo(targetRegNo);
      if (!targetUser || targetUser.role !== 'student') {
        res.status(404).json({ error: 'Student registration number not found.' });
        return;
      }

      if (!title?.trim() || !issuer?.trim() || !issueDate?.trim() || !credentialId?.trim()) {
        res.status(400).json({
          error: 'Certificate title, issuer, issue date, and credential ID are required.',
        });
        return;
      }

      if (fileDataUrl && fileDataUrl.length > 900_000) {
        res.status(400).json({ error: 'Attached certificate file exceeds 650 KB limit.' });
        return;
      }

      const created = await createCertificate({
        regNo: targetUser.regNo,
        studentName: targetUser.name,
        department: targetUser.department,
        section: targetUser.section,
        title: title.trim().slice(0, 120),
        category: category || 'Course Completion',
        issuer: issuer.trim().slice(0, 120),
        issueDate: issueDate.trim().slice(0, 20),
        credentialId: credentialId.trim().toUpperCase().slice(0, 60),
        fileName: fileName?.slice(0, 120),
        fileType: fileType?.slice(0, 80),
        fileDataUrl,
        uploadedBy: user.regNo,
      });
      res.status(201).json({ certificate: created });
    } catch (error) {
      console.error('Certificate create error:', error);
      res.status(500).json({ error: 'Failed to store certificate.' });
    }
  });

  app.delete(
    '/api/certificates/:id',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const user = req.portalUser!;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const existing = await getCertificateById(id);
        if (!existing) {
          res.status(404).json({ error: 'Certificate not found.' });
          return;
        }
        if (user.role !== 'admin' && existing.regNo !== user.regNo) {
          res.status(403).json({ error: 'Not authorized to remove this certificate.' });
          return;
        }
        await deleteCertificate(id);
        res.json({ ok: true });
      } catch (error) {
        console.error('Certificate delete error:', error);
        res.status(500).json({ error: 'Failed to delete certificate.' });
      }
    }
  );

  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Narasaraopet Engineering College Portal listening on port ${PORT}`);
  });
}

startServer();
