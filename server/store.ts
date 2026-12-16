import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AttendanceRecord,
  CertificateRecord,
  Department,
  ExamMark,
  PortalUser,
  Section,
  TimetableSlot,
} from '../src/types/portal.ts';
import {
  computeGradeAndStatus,
  createInitialSeed,
  type StoredUser,
  verifyPassword,
} from './seedData.ts';

interface LocalDatabase {
  users: StoredUser[];
  timetables: TimetableSlot[];
  attendance: AttendanceRecord[];
  marks: ExamMark[];
  certificates: CertificateRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'nec-portal-db.json');

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key || url.includes('MY_') || key.includes('MY_')) {
    return null;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch {
    return null;
  }
}

function readLocalDb(): LocalDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seeded = createInitialSeed();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seeded, null, 2), 'utf-8');
    return seeded;
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  return JSON.parse(raw) as LocalDatabase;
}

function writeLocalDb(db: LocalDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function toPublicUser(user: StoredUser): PortalUser {
  return {
    regNo: user.regNo,
    name: user.name,
    role: user.role,
    department: user.department,
    section: user.section,
    year: user.year,
    designation: user.designation,
  };
}

let supabaseSeeded = false;

async function ensureSupabaseSeeded(supabase: SupabaseClient): Promise<void> {
  if (supabaseSeeded) return;
  const { count, error } = await supabase
    .from('portal_users')
    .select('reg_no', { count: 'exact', head: true });

  if (error) {
    throw new Error(`Supabase query failed: ${error.message}`);
  }

  if ((count ?? 0) === 0) {
    const seed = createInitialSeed();
    await supabase.from('portal_users').upsert(
      seed.users.map((u) => ({
        reg_no: u.regNo,
        password_hash: u.passwordHash,
        name: u.name,
        role: u.role,
        department: u.department,
        section: u.section ?? null,
        year: u.year ?? null,
        designation: u.designation ?? null,
      }))
    );

    await supabase.from('timetables').upsert(
      seed.timetables.map((t) => ({
        id: t.id,
        department: t.department,
        section: t.section,
        day: t.day,
        period: t.period,
        subject_code: t.subjectCode,
        subject_name: t.subjectName,
        faculty_name: t.facultyName,
        room: t.room,
        updated_by: t.updatedBy,
        updated_at: t.updatedAt,
      }))
    );

    await supabase.from('attendance_records').upsert(
      seed.attendance.map((a) => ({
        id: a.id,
        reg_no: a.regNo,
        student_name: a.studentName,
        department: a.department,
        section: a.section,
        date: a.date,
        subject_code: a.subjectCode,
        subject_name: a.subjectName,
        period: a.period,
        status: a.status,
        marked_by: a.markedBy,
        updated_at: a.updatedAt,
      }))
    );

    await supabase.from('exam_marks').upsert(
      seed.marks.map((m) => ({
        id: m.id,
        reg_no: m.regNo,
        student_name: m.studentName,
        department: m.department,
        section: m.section,
        semester: m.semester,
        exam_type: m.examType,
        subject_code: m.subjectCode,
        subject_name: m.subjectName,
        credits: m.credits,
        internal_marks: m.internalMarks,
        external_marks: m.externalMarks,
        total_marks: m.totalMarks,
        grade: m.grade,
        result_status: m.resultStatus,
        published_by: m.publishedBy,
        published_at: m.publishedAt,
      }))
    );

    await supabase.from('certificates').upsert(
      seed.certificates.map((c) => ({
        id: c.id,
        reg_no: c.regNo,
        student_name: c.studentName,
        department: c.department,
        section: c.section ?? null,
        title: c.title,
        category: c.category,
        issuer: c.issuer,
        issue_date: c.issueDate,
        credential_id: c.credentialId,
        file_name: c.fileName ?? null,
        file_type: c.fileType ?? null,
        file_data_url: c.fileDataUrl ?? null,
        uploaded_by: c.uploadedBy,
        created_at: c.createdAt,
      }))
    );
  }
  supabaseSeeded = true;
}

export async function authenticateUser(
  regNo: string,
  password: string
): Promise<PortalUser | null> {
  const normalized = regNo.trim().toUpperCase();
  const supabase = getSupabaseClient();

  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { data, error } = await supabase
        .from('portal_users')
        .select('*')
        .eq('reg_no', normalized)
        .maybeSingle();
      if (!error && data && verifyPassword(password, data.password_hash)) {
        return {
          regNo: data.reg_no,
          name: data.name,
          role: data.role,
          department: data.department,
          section: data.section ?? undefined,
          year: data.year ?? undefined,
          designation: data.designation ?? undefined,
        };
      }
      if (!error) return null;
    } catch (err) {
      console.error('Supabase auth error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  const user = db.users.find((u) => u.regNo.toUpperCase() === normalized);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return null;
  }
  return toPublicUser(user);
}

export async function getUserByRegNo(regNo: string): Promise<PortalUser | null> {
  const normalized = regNo.trim().toUpperCase();
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { data, error } = await supabase
        .from('portal_users')
        .select('reg_no, name, role, department, section, year, designation')
        .eq('reg_no', normalized)
        .maybeSingle();
      if (!error && data) {
        return {
          regNo: data.reg_no,
          name: data.name,
          role: data.role,
          department: data.department,
          section: data.section ?? undefined,
          year: data.year ?? undefined,
          designation: data.designation ?? undefined,
        };
      }
      if (!error) return null;
    } catch (err) {
      console.error('Supabase getUser error, using local fallback:', err);
    }
  }
  const db = readLocalDb();
  const user = db.users.find((u) => u.regNo.toUpperCase() === normalized);
  return user ? toPublicUser(user) : null;
}

export async function listStudents(filters?: {
  department?: Department;
  section?: Section;
}): Promise<PortalUser[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      let query = supabase
        .from('portal_users')
        .select('reg_no, name, role, department, section, year')
        .eq('role', 'student')
        .order('reg_no', { ascending: true });
      if (filters?.department) query = query.eq('department', filters.department);
      if (filters?.section) query = query.eq('section', filters.section);
      const { data, error } = await query;
      if (!error && data) {
        return data.map((u) => ({
          regNo: u.reg_no,
          name: u.name,
          role: 'student',
          department: u.department,
          section: u.section ?? undefined,
          year: u.year ?? undefined,
        }));
      }
    } catch (err) {
      console.error('Supabase listStudents error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  return db.users
    .filter((u) => u.role === 'student')
    .filter((u) => (!filters?.department ? true : u.department === filters.department))
    .filter((u) => (!filters?.section ? true : u.section === filters.section))
    .map(toPublicUser)
    .sort((a, b) => a.regNo.localeCompare(b.regNo));
}

export async function listTimetableSlots(
  department: Department,
  section: Section
): Promise<TimetableSlot[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { data, error } = await supabase
        .from('timetables')
        .select('*')
        .eq('department', department)
        .eq('section', section);
      if (!error && data) {
        return data.map((row) => ({
          id: row.id,
          department: row.department,
          section: row.section,
          day: row.day,
          period: row.period,
          subjectCode: row.subject_code,
          subjectName: row.subject_name,
          facultyName: row.faculty_name,
          room: row.room,
          updatedBy: row.updated_by,
          updatedAt: row.updated_at,
        }));
      }
    } catch (err) {
      console.error('Supabase listTimetableSlots error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  return db.timetables.filter(
    (slot) => slot.department === department && slot.section === section
  );
}

export async function upsertTimetableSlot(
  slot: Omit<TimetableSlot, 'id' | 'updatedAt'>
): Promise<TimetableSlot> {
  const now = new Date().toISOString();
  const id = `${slot.department}-${slot.section}-${slot.day}-${slot.period}`.replace(/\s+/g, '');
  const fullSlot: TimetableSlot = { ...slot, id, updatedAt: now };

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { error } = await supabase.from('timetables').upsert(
        {
          id: fullSlot.id,
          department: fullSlot.department,
          section: fullSlot.section,
          day: fullSlot.day,
          period: fullSlot.period,
          subject_code: fullSlot.subjectCode,
          subject_name: fullSlot.subjectName,
          faculty_name: fullSlot.facultyName,
          room: fullSlot.room,
          updated_by: fullSlot.updatedBy,
          updated_at: fullSlot.updatedAt,
        },
        { onConflict: 'department,section,day,period' }
      );
      if (!error) return fullSlot;
    } catch (err) {
      console.error('Supabase upsertTimetableSlot error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  const idx = db.timetables.findIndex(
    (t) =>
      t.department === slot.department &&
      t.section === slot.section &&
      t.day === slot.day &&
      t.period === slot.period
  );
  if (idx >= 0) {
    db.timetables[idx] = fullSlot;
  } else {
    db.timetables.push(fullSlot);
  }
  writeLocalDb(db);
  return fullSlot;
}

export async function deleteTimetableSlot(
  department: Department,
  section: Section,
  day: TimetableSlot['day'],
  period: string
): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { error } = await supabase
        .from('timetables')
        .delete()
        .eq('department', department)
        .eq('section', section)
        .eq('day', day)
        .eq('period', period);
      if (!error) return;
    } catch (err) {
      console.error('Supabase deleteTimetableSlot error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  db.timetables = db.timetables.filter(
    (t) =>
      !(
        t.department === department &&
        t.section === section &&
        t.day === day &&
        t.period === period
      )
  );
  writeLocalDb(db);
}

export async function listAttendanceRecords(filters?: {
  regNo?: string;
  department?: Department;
  section?: Section;
  date?: string;
}): Promise<AttendanceRecord[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      let query = supabase
        .from('attendance_records')
        .select('*')
        .order('date', { ascending: false });
      if (filters?.regNo) query = query.eq('reg_no', filters.regNo);
      if (filters?.department) query = query.eq('department', filters.department);
      if (filters?.section) query = query.eq('section', filters.section);
      if (filters?.date) query = query.eq('date', filters.date);
      const { data, error } = await query;
      if (!error && data) {
        return data.map((row) => ({
          id: row.id,
          regNo: row.reg_no,
          studentName: row.student_name,
          department: row.department,
          section: row.section,
          date: row.date,
          subjectCode: row.subject_code,
          subjectName: row.subject_name,
          period: row.period,
          status: row.status,
          markedBy: row.marked_by,
          updatedAt: row.updated_at,
        }));
      }
    } catch (err) {
      console.error('Supabase listAttendance error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  return db.attendance
    .filter((r) => (!filters?.regNo ? true : r.regNo === filters.regNo))
    .filter((r) => (!filters?.department ? true : r.department === filters.department))
    .filter((r) => (!filters?.section ? true : r.section === filters.section))
    .filter((r) => (!filters?.date ? true : r.date === filters.date))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function bulkSaveAttendance(
  records: Omit<AttendanceRecord, 'id' | 'updatedAt'>[]
): Promise<AttendanceRecord[]> {
  const now = new Date().toISOString();
  const saved: AttendanceRecord[] = records.map((rec) => ({
    ...rec,
    id: `${rec.regNo}-${rec.date}-${rec.period}`.replace(/\s+/g, ''),
    updatedAt: now,
  }));

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { error } = await supabase.from('attendance_records').upsert(
        saved.map((a) => ({
          id: a.id,
          reg_no: a.regNo,
          student_name: a.studentName,
          department: a.department,
          section: a.section,
          date: a.date,
          subject_code: a.subjectCode,
          subject_name: a.subjectName,
          period: a.period,
          status: a.status,
          marked_by: a.markedBy,
          updated_at: a.updatedAt,
        })),
        { onConflict: 'reg_no,date,period' }
      );
      if (!error) return saved;
    } catch (err) {
      console.error('Supabase bulkSaveAttendance error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  for (const item of saved) {
    const idx = db.attendance.findIndex(
      (a) => a.regNo === item.regNo && a.date === item.date && a.period === item.period
    );
    if (idx >= 0) {
      db.attendance[idx] = item;
    } else {
      db.attendance.push(item);
    }
  }
  writeLocalDb(db);
  return saved;
}

export async function listExamMarks(filters?: {
  regNo?: string;
  department?: Department;
  section?: Section;
  semester?: string;
  examType?: string;
}): Promise<ExamMark[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      let query = supabase
        .from('exam_marks')
        .select('*')
        .order('reg_no', { ascending: true });
      if (filters?.regNo) query = query.eq('reg_no', filters.regNo);
      if (filters?.department) query = query.eq('department', filters.department);
      if (filters?.section) query = query.eq('section', filters.section);
      if (filters?.semester) query = query.eq('semester', filters.semester);
      if (filters?.examType) query = query.eq('exam_type', filters.examType);
      const { data, error } = await query;
      if (!error && data) {
        return data.map((row) => ({
          id: row.id,
          regNo: row.reg_no,
          studentName: row.student_name,
          department: row.department,
          section: row.section,
          semester: row.semester,
          examType: row.exam_type,
          subjectCode: row.subject_code,
          subjectName: row.subject_name,
          credits: row.credits,
          internalMarks: row.internal_marks,
          externalMarks: row.external_marks,
          totalMarks: row.total_marks,
          grade: row.grade,
          resultStatus: row.result_status,
          publishedBy: row.published_by,
          publishedAt: row.published_at,
        }));
      }
    } catch (err) {
      console.error('Supabase listExamMarks error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  return db.marks
    .filter((m) => (!filters?.regNo ? true : m.regNo === filters.regNo))
    .filter((m) => (!filters?.department ? true : m.department === filters.department))
    .filter((m) => (!filters?.section ? true : m.section === filters.section))
    .filter((m) => (!filters?.semester ? true : m.semester === filters.semester))
    .filter((m) => (!filters?.examType ? true : m.examType === filters.examType))
    .sort((a, b) => a.regNo.localeCompare(b.regNo) || a.subjectCode.localeCompare(b.subjectCode));
}

export async function upsertExamMark(input: {
  regNo: string;
  studentName: string;
  department: Department;
  section: Section;
  semester: string;
  examType: string;
  subjectCode: string;
  subjectName: string;
  credits: number;
  internalMarks: number;
  externalMarks: number;
  publishedBy: string;
}): Promise<ExamMark> {
  const totalMarks = input.internalMarks + input.externalMarks;
  const { grade, resultStatus } = computeGradeAndStatus(totalMarks);
  const now = new Date().toISOString();
  const id = `${input.regNo}-${input.semester}-${input.examType}-${input.subjectCode}`.replace(
    /\s+/g,
    ''
  );

  const record: ExamMark = {
    ...input,
    id,
    totalMarks,
    grade,
    resultStatus,
    publishedAt: now,
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { error } = await supabase.from('exam_marks').upsert(
        {
          id: record.id,
          reg_no: record.regNo,
          student_name: record.studentName,
          department: record.department,
          section: record.section,
          semester: record.semester,
          exam_type: record.examType,
          subject_code: record.subjectCode,
          subject_name: record.subjectName,
          credits: record.credits,
          internal_marks: record.internalMarks,
          external_marks: record.externalMarks,
          total_marks: record.totalMarks,
          grade: record.grade,
          result_status: record.resultStatus,
          published_by: record.publishedBy,
          published_at: record.publishedAt,
        },
        { onConflict: 'reg_no,semester,exam_type,subject_code' }
      );
      if (!error) return record;
    } catch (err) {
      console.error('Supabase upsertExamMark error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  const idx = db.marks.findIndex(
    (m) =>
      m.regNo === record.regNo &&
      m.semester === record.semester &&
      m.examType === record.examType &&
      m.subjectCode === record.subjectCode
  );
  if (idx >= 0) {
    db.marks[idx] = record;
  } else {
    db.marks.push(record);
  }
  writeLocalDb(db);
  return record;
}

export async function listCertificates(filters?: {
  regNo?: string;
  department?: Department;
}): Promise<CertificateRecord[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      let query = supabase
        .from('certificates')
        .select('*')
        .order('created_at', { ascending: false });
      if (filters?.regNo) query = query.eq('reg_no', filters.regNo);
      if (filters?.department) query = query.eq('department', filters.department);
      const { data, error } = await query;
      if (!error && data) {
        return data.map((row) => ({
          id: row.id,
          regNo: row.reg_no,
          studentName: row.student_name,
          department: row.department,
          section: row.section ?? undefined,
          title: row.title,
          category: row.category,
          issuer: row.issuer,
          issueDate: row.issue_date,
          credentialId: row.credential_id,
          fileName: row.file_name ?? undefined,
          fileType: row.file_type ?? undefined,
          fileDataUrl: row.file_data_url ?? undefined,
          uploadedBy: row.uploaded_by,
          createdAt: row.created_at,
        }));
      }
    } catch (err) {
      console.error('Supabase listCertificates error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  return db.certificates
    .filter((c) => (!filters?.regNo ? true : c.regNo === filters.regNo))
    .filter((c) => (!filters?.department ? true : c.department === filters.department))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createCertificate(
  input: Omit<CertificateRecord, 'id' | 'createdAt'>
): Promise<CertificateRecord> {
  const now = new Date().toISOString();
  const record: CertificateRecord = {
    ...input,
    id: `cert-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: now,
  };

  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { error } = await supabase.from('certificates').insert({
        id: record.id,
        reg_no: record.regNo,
        student_name: record.studentName,
        department: record.department,
        section: record.section ?? null,
        title: record.title,
        category: record.category,
        issuer: record.issuer,
        issue_date: record.issueDate,
        credential_id: record.credentialId,
        file_name: record.fileName ?? null,
        file_type: record.fileType ?? null,
        file_data_url: record.fileDataUrl ?? null,
        uploaded_by: record.uploadedBy,
        created_at: record.createdAt,
      });
      if (!error) return record;
    } catch (err) {
      console.error('Supabase createCertificate error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  db.certificates.unshift(record);
  writeLocalDb(db);
  return record;
}

export async function getCertificateById(id: string): Promise<CertificateRecord | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { data, error } = await supabase
        .from('certificates')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        return {
          id: data.id,
          regNo: data.reg_no,
          studentName: data.student_name,
          department: data.department,
          section: data.section ?? undefined,
          title: data.title,
          category: data.category,
          issuer: data.issuer,
          issueDate: data.issue_date,
          credentialId: data.credential_id,
          fileName: data.file_name ?? undefined,
          fileType: data.file_type ?? undefined,
          fileDataUrl: data.file_data_url ?? undefined,
          uploadedBy: data.uploaded_by,
          createdAt: data.created_at,
        };
      }
      if (!error) return null;
    } catch (err) {
      console.error('Supabase getCertificateById error, using local fallback:', err);
    }
  }
  const db = readLocalDb();
  return db.certificates.find((c) => c.id === id) ?? null;
}

export async function deleteCertificate(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await ensureSupabaseSeeded(supabase);
      const { error } = await supabase.from('certificates').delete().eq('id', id);
      if (!error) return;
    } catch (err) {
      console.error('Supabase deleteCertificate error, using local fallback:', err);
    }
  }

  const db = readLocalDb();
  db.certificates = db.certificates.filter((c) => c.id !== id);
  writeLocalDb(db);
}
