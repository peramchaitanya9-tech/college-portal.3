import crypto from 'node:crypto';
import type {
  AttendanceRecord,
  CertificateRecord,
  Department,
  ExamMark,
  PortalUser,
  Section,
  TimetableSlot,
} from '../src/types/portal.ts';

export interface StoredUser extends PortalUser {
  passwordHash: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (candidate.length !== original.length) return false;
  return crypto.timingSafeEqual(candidate, original);
}

export function computeGradeAndStatus(total: number): {
  grade: ExamMark['grade'];
  resultStatus: ExamMark['resultStatus'];
} {
  if (total >= 90) return { grade: 'O', resultStatus: 'Pass' };
  if (total >= 80) return { grade: 'A+', resultStatus: 'Pass' };
  if (total >= 70) return { grade: 'A', resultStatus: 'Pass' };
  if (total >= 60) return { grade: 'B+', resultStatus: 'Pass' };
  if (total >= 50) return { grade: 'B', resultStatus: 'Pass' };
  if (total >= 40) return { grade: 'C', resultStatus: 'Pass' };
  return { grade: 'F', resultStatus: 'Fail' };
}

export function createInitialSeed(): {
  users: StoredUser[];
  timetables: TimetableSlot[];
  attendance: AttendanceRecord[];
  marks: ExamMark[];
  certificates: CertificateRecord[];
} {
  const studentPass = hashPassword('nec@2026');
  const adminPass = hashPassword('admin@2026');

  const users: StoredUser[] = [
    {
      regNo: '23471A0501',
      passwordHash: studentPass,
      name: 'K. Sai Charan',
      role: 'student',
      department: 'CSE',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0502',
      passwordHash: studentPass,
      name: 'M. Divya Sri',
      role: 'student',
      department: 'CSE',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0503',
      passwordHash: studentPass,
      name: 'P. Karthikeya',
      role: 'student',
      department: 'CSE',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0504',
      passwordHash: studentPass,
      name: 'R. Ananya Reddy',
      role: 'student',
      department: 'CSE',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0505',
      passwordHash: studentPass,
      name: 'V. Siddharth',
      role: 'student',
      department: 'CSE',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0565',
      passwordHash: studentPass,
      name: 'T. Harsha Vardhan',
      role: 'student',
      department: 'CSE',
      section: 'B',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0566',
      passwordHash: studentPass,
      name: 'S. Bhavani',
      role: 'student',
      department: 'CSE',
      section: 'B',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0401',
      passwordHash: studentPass,
      name: 'V. Lakshmi Prasanna',
      role: 'student',
      department: 'ECE',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0402',
      passwordHash: studentPass,
      name: 'B. Naveen Kumar',
      role: 'student',
      department: 'ECE',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A4201',
      passwordHash: studentPass,
      name: 'S. Meghana',
      role: 'student',
      department: 'AIML',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0201',
      passwordHash: studentPass,
      name: 'G. Praveen',
      role: 'student',
      department: 'EEE',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0301',
      passwordHash: studentPass,
      name: 'D. Sumanth',
      role: 'student',
      department: 'MECH',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A0101',
      passwordHash: studentPass,
      name: 'N. Kavya',
      role: 'student',
      department: 'CIVIL',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: '23471A1201',
      passwordHash: studentPass,
      name: 'A. Rohit Varma',
      role: 'student',
      department: 'IT',
      section: 'A',
      year: 'III B.Tech',
    },
    {
      regNo: 'NEC-ADMIN-01',
      passwordHash: adminPass,
      name: 'Dr. S. Venkateswara Rao',
      role: 'admin',
      department: 'CSE',
      designation: 'Dean of Academics',
    },
    {
      regNo: 'NEC-FAC-02',
      passwordHash: adminPass,
      name: 'Prof. K. Padmavathi',
      role: 'admin',
      department: 'ECE',
      designation: 'Head of Department · ECE',
    },
  ];

  const now = new Date().toISOString();

  const makeSlot = (
    department: Department,
    section: Section,
    day: TimetableSlot['day'],
    period: string,
    subjectCode: string,
    subjectName: string,
    facultyName: string,
    room: string
  ): TimetableSlot => ({
    id: `${department}-${section}-${day}-${period}`.replace(/\s+/g, ''),
    department,
    section,
    day,
    period,
    subjectCode,
    subjectName,
    facultyName,
    room,
    updatedBy: 'NEC-ADMIN-01',
    updatedAt: now,
  });

  const timetables: TimetableSlot[] = [
    // CSE Section A
    makeSlot('CSE', 'A', 'Monday', '09:00 - 09:50', 'CS501', 'Compiler Design', 'Dr. R. Srinivas', 'C-301'),
    makeSlot('CSE', 'A', 'Monday', '09:50 - 10:40', 'CS502', 'Computer Networks', 'Prof. M. Madhavi', 'C-301'),
    makeSlot('CSE', 'A', 'Monday', '10:55 - 11:45', 'CS503', 'Operating Systems', 'Prof. P. Rajesh', 'C-301'),
    makeSlot('CSE', 'A', 'Monday', '11:45 - 12:35', 'CS504', 'Database Management', 'Dr. K. Anitha', 'C-301'),
    makeSlot('CSE', 'A', 'Monday', '13:30 - 14:20', 'CS511', 'Networks & OS Lab', 'Prof. M. Madhavi', 'Lab-2'),
    makeSlot('CSE', 'A', 'Monday', '14:20 - 15:10', 'CS511', 'Networks & OS Lab', 'Prof. M. Madhavi', 'Lab-2'),

    makeSlot('CSE', 'A', 'Tuesday', '09:00 - 09:50', 'CS503', 'Operating Systems', 'Prof. P. Rajesh', 'C-301'),
    makeSlot('CSE', 'A', 'Tuesday', '09:50 - 10:40', 'CS505', 'Machine Learning', 'Dr. T. Suresh', 'C-301'),
    makeSlot('CSE', 'A', 'Tuesday', '10:55 - 11:45', 'CS501', 'Compiler Design', 'Dr. R. Srinivas', 'C-301'),
    makeSlot('CSE', 'A', 'Tuesday', '11:45 - 12:35', 'CS502', 'Computer Networks', 'Prof. M. Madhavi', 'C-301'),
    makeSlot('CSE', 'A', 'Tuesday', '13:30 - 14:20', 'HS501', 'Professional Ethics', 'Prof. L. Deepika', 'C-301'),

    makeSlot('CSE', 'A', 'Wednesday', '09:00 - 09:50', 'CS504', 'Database Management', 'Dr. K. Anitha', 'C-301'),
    makeSlot('CSE', 'A', 'Wednesday', '09:50 - 10:40', 'CS505', 'Machine Learning', 'Dr. T. Suresh', 'C-301'),
    makeSlot('CSE', 'A', 'Wednesday', '10:55 - 11:45', 'CS512', 'DBMS & ML Lab', 'Dr. K. Anitha', 'Lab-4'),
    makeSlot('CSE', 'A', 'Wednesday', '11:45 - 12:35', 'CS512', 'DBMS & ML Lab', 'Dr. K. Anitha', 'Lab-4'),
    makeSlot('CSE', 'A', 'Wednesday', '14:20 - 15:10', 'CS501', 'Compiler Design', 'Dr. R. Srinivas', 'C-301'),

    makeSlot('CSE', 'A', 'Thursday', '09:00 - 09:50', 'CS502', 'Computer Networks', 'Prof. M. Madhavi', 'C-301'),
    makeSlot('CSE', 'A', 'Thursday', '09:50 - 10:40', 'CS503', 'Operating Systems', 'Prof. P. Rajesh', 'C-301'),
    makeSlot('CSE', 'A', 'Thursday', '10:55 - 11:45', 'CS505', 'Machine Learning', 'Dr. T. Suresh', 'C-301'),
    makeSlot('CSE', 'A', 'Thursday', '13:30 - 14:20', 'CS504', 'Database Management', 'Dr. K. Anitha', 'C-301'),
    makeSlot('CSE', 'A', 'Thursday', '15:10 - 16:00', 'APT50', 'Placement & Coding', 'Training Cell', 'Seminar Hall'),

    makeSlot('CSE', 'A', 'Friday', '09:00 - 09:50', 'CS505', 'Machine Learning', 'Dr. T. Suresh', 'C-301'),
    makeSlot('CSE', 'A', 'Friday', '09:50 - 10:40', 'CS501', 'Compiler Design', 'Dr. R. Srinivas', 'C-301'),
    makeSlot('CSE', 'A', 'Friday', '10:55 - 11:45', 'CS504', 'Database Management', 'Dr. K. Anitha', 'C-301'),
    makeSlot('CSE', 'A', 'Friday', '11:45 - 12:35', 'HS501', 'Professional Ethics', 'Prof. L. Deepika', 'C-301'),
    makeSlot('CSE', 'A', 'Friday', '13:30 - 14:20', 'CS502', 'Computer Networks', 'Prof. M. Madhavi', 'C-301'),

    makeSlot('CSE', 'A', 'Saturday', '09:00 - 09:50', 'CS503', 'Operating Systems', 'Prof. P. Rajesh', 'C-301'),
    makeSlot('CSE', 'A', 'Saturday', '09:50 - 10:40', 'PROJ5', 'Mini Project Review', 'Dr. R. Srinivas', 'C-301'),
    makeSlot('CSE', 'A', 'Saturday', '10:55 - 11:45', 'PROJ5', 'Mini Project Review', 'Dr. R. Srinivas', 'C-301'),

    // CSE Section B
    makeSlot('CSE', 'B', 'Monday', '09:00 - 09:50', 'CS502', 'Computer Networks', 'Prof. M. Madhavi', 'C-302'),
    makeSlot('CSE', 'B', 'Monday', '09:50 - 10:40', 'CS501', 'Compiler Design', 'Dr. R. Srinivas', 'C-302'),
    makeSlot('CSE', 'B', 'Tuesday', '09:00 - 09:50', 'CS504', 'Database Management', 'Dr. K. Anitha', 'C-302'),
    makeSlot('CSE', 'B', 'Wednesday', '10:55 - 11:45', 'CS505', 'Machine Learning', 'Dr. T. Suresh', 'C-302'),

    // ECE Section A
    makeSlot('ECE', 'A', 'Monday', '09:00 - 09:50', 'EC501', 'Digital Signal Processing', 'Prof. K. Padmavathi', 'E-204'),
    makeSlot('ECE', 'A', 'Monday', '09:50 - 10:40', 'EC502', 'VLSI Design', 'Dr. B. Ramesh', 'E-204'),
    makeSlot('ECE', 'A', 'Tuesday', '10:55 - 11:45', 'EC503', 'Microcontrollers & Embedded', 'Prof. G. Kiran', 'E-204'),
    makeSlot('ECE', 'A', 'Wednesday', '13:30 - 14:20', 'EC511', 'VLSI & Embedded Lab', 'Dr. B. Ramesh', 'EC Lab-1'),

    // AIML Section A
    makeSlot('AIML', 'A', 'Monday', '09:00 - 09:50', 'AI501', 'Deep Learning Architectures', 'Dr. S. Narayana', 'A-102'),
    makeSlot('AIML', 'A', 'Tuesday', '09:50 - 10:40', 'AI502', 'Natural Language Processing', 'Prof. P. Jyothi', 'A-102'),

    // EEE Section A
    makeSlot('EEE', 'A', 'Monday', '09:00 - 09:50', 'EE501', 'Power Systems II', 'Dr. M. Bhaskar', 'B-105'),
    makeSlot('EEE', 'A', 'Tuesday', '10:55 - 11:45', 'EE502', 'Control Systems', 'Prof. R. Sudha', 'B-105'),

    // IT Section A
    makeSlot('IT', 'A', 'Monday', '09:00 - 09:50', 'IT501', 'Cloud Computing', 'Prof. N. Teja', 'D-201'),

    // MECH Section A
    makeSlot('MECH', 'A', 'Monday', '09:00 - 09:50', 'ME501', 'Heat Transfer', 'Dr. K. Subba Rao', 'M-101'),

    // CIVIL Section A
    makeSlot('CIVIL', 'A', 'Monday', '09:00 - 09:50', 'CE501', 'Structural Analysis II', 'Prof. V. Prasad', 'CV-104'),
  ];

  const attendance: AttendanceRecord[] = [
    {
      id: 'att-1',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      date: '2026-12-14',
      subjectCode: 'CS501',
      subjectName: 'Compiler Design',
      period: '09:00 - 09:50',
      status: 'Present',
      markedBy: 'NEC-ADMIN-01',
      updatedAt: now,
    },
    {
      id: 'att-2',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      date: '2026-12-14',
      subjectCode: 'CS502',
      subjectName: 'Computer Networks',
      period: '09:50 - 10:40',
      status: 'Present',
      markedBy: 'NEC-ADMIN-01',
      updatedAt: now,
    },
    {
      id: 'att-3',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      date: '2026-12-14',
      subjectCode: 'CS503',
      subjectName: 'Operating Systems',
      period: '10:55 - 11:45',
      status: 'Present',
      markedBy: 'NEC-ADMIN-01',
      updatedAt: now,
    },
    {
      id: 'att-4',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      date: '2026-12-14',
      subjectCode: 'CS504',
      subjectName: 'Database Management',
      period: '11:45 - 12:35',
      status: 'Absent',
      markedBy: 'NEC-ADMIN-01',
      updatedAt: now,
    },
    {
      id: 'att-5',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      date: '2026-12-15',
      subjectCode: 'CS503',
      subjectName: 'Operating Systems',
      period: '09:00 - 09:50',
      status: 'Present',
      markedBy: 'NEC-ADMIN-01',
      updatedAt: now,
    },
    {
      id: 'att-6',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      date: '2026-12-15',
      subjectCode: 'CS505',
      subjectName: 'Machine Learning',
      period: '09:50 - 10:40',
      status: 'Present',
      markedBy: 'NEC-ADMIN-01',
      updatedAt: now,
    },
    {
      id: 'att-7',
      regNo: '23471A0502',
      studentName: 'M. Divya Sri',
      department: 'CSE',
      section: 'A',
      date: '2026-12-15',
      subjectCode: 'CS503',
      subjectName: 'Operating Systems',
      period: '09:00 - 09:50',
      status: 'Present',
      markedBy: 'NEC-ADMIN-01',
      updatedAt: now,
    },
    {
      id: 'att-8',
      regNo: '23471A0503',
      studentName: 'P. Karthikeya',
      department: 'CSE',
      section: 'A',
      date: '2026-12-15',
      subjectCode: 'CS503',
      subjectName: 'Operating Systems',
      period: '09:00 - 09:50',
      status: 'Absent',
      markedBy: 'NEC-ADMIN-01',
      updatedAt: now,
    },
  ];

  const makeMark = (
    regNo: string,
    studentName: string,
    department: Department,
    section: Section,
    semester: string,
    examType: string,
    subjectCode: string,
    subjectName: string,
    credits: number,
    internalMarks: number,
    externalMarks: number
  ): ExamMark => {
    const totalMarks = internalMarks + externalMarks;
    const { grade, resultStatus } = computeGradeAndStatus(totalMarks);
    return {
      id: `${regNo}-${semester}-${examType}-${subjectCode}`.replace(/\s+/g, ''),
      regNo,
      studentName,
      department,
      section,
      semester,
      examType,
      subjectCode,
      subjectName,
      credits,
      internalMarks,
      externalMarks,
      totalMarks,
      grade,
      resultStatus,
      publishedBy: 'NEC-ADMIN-01',
      publishedAt: now,
    };
  };

  const marks: ExamMark[] = [
    makeMark('23471A0501', 'K. Sai Charan', 'CSE', 'A', 'Semester V', 'End Semester', 'CS501', 'Compiler Design', 3, 27, 61),
    makeMark('23471A0501', 'K. Sai Charan', 'CSE', 'A', 'Semester V', 'End Semester', 'CS502', 'Computer Networks', 3, 28, 64),
    makeMark('23471A0501', 'K. Sai Charan', 'CSE', 'A', 'Semester V', 'End Semester', 'CS503', 'Operating Systems', 3, 25, 56),
    makeMark('23471A0501', 'K. Sai Charan', 'CSE', 'A', 'Semester V', 'End Semester', 'CS504', 'Database Management', 3, 29, 63),
    makeMark('23471A0501', 'K. Sai Charan', 'CSE', 'A', 'Semester V', 'End Semester', 'CS505', 'Machine Learning', 4, 26, 58),
    makeMark('23471A0502', 'M. Divya Sri', 'CSE', 'A', 'Semester V', 'End Semester', 'CS501', 'Compiler Design', 3, 29, 65),
    makeMark('23471A0502', 'M. Divya Sri', 'CSE', 'A', 'Semester V', 'End Semester', 'CS502', 'Computer Networks', 3, 27, 60),
    makeMark('23471A0401', 'V. Lakshmi Prasanna', 'ECE', 'A', 'Semester V', 'End Semester', 'EC501', 'Digital Signal Processing', 4, 28, 62),
  ];

  const certificates: CertificateRecord[] = [
    {
      id: 'cert-nec-101',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      title: 'IV Semester Official Academic Grade Memo',
      category: 'Academic Memo',
      issuer: 'Controller of Examinations · NEC',
      issueDate: '2026-07-18',
      credentialId: 'NEC-EX-2026-0501',
      uploadedBy: 'NEC-ADMIN-01',
      createdAt: now,
    },
    {
      id: 'cert-nec-102',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      title: 'Summer Software Engineering Internship',
      category: 'Internship',
      issuer: 'AICTE · EduSkills Virtual Internship',
      issueDate: '2026-09-05',
      credentialId: 'AICTE-INT-88421',
      uploadedBy: '23471A0501',
      createdAt: now,
    },
    {
      id: 'cert-nec-103',
      regNo: '23471A0501',
      studentName: 'K. Sai Charan',
      department: 'CSE',
      section: 'A',
      title: 'Bonafide & Conduct Certificate',
      category: 'Bonafide',
      issuer: 'Office of the Principal · Narasaraopet Engineering College',
      issueDate: '2026-10-12',
      credentialId: 'NEC-BON-2026-412',
      uploadedBy: 'NEC-ADMIN-01',
      createdAt: now,
    },
    {
      id: 'cert-nec-104',
      regNo: '23471A0502',
      studentName: 'M. Divya Sri',
      department: 'CSE',
      section: 'A',
      title: 'Departmental Merit Scholarship Certificate',
      category: 'Merit',
      issuer: 'Narasaraopet Engineering College',
      issueDate: '2026-08-22',
      credentialId: 'NEC-MERIT-2026-019',
      uploadedBy: 'NEC-ADMIN-01',
      createdAt: now,
    },
  ];

  return { users, timetables, attendance, marks, certificates };
}
