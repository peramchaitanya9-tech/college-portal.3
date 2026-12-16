export type UserRole = 'student' | 'admin';

export type Department = 'CSE' | 'ECE' | 'EEE' | 'MECH' | 'CIVIL' | 'AIML' | 'IT';

export type Section = 'A' | 'B' | 'C';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export const DEPARTMENTS: { code: Department; name: string }[] = [
  { code: 'CSE', name: 'Computer Science & Engineering' },
  { code: 'AIML', name: 'Artificial Intelligence & Machine Learning' },
  { code: 'ECE', name: 'Electronics & Communication Engineering' },
  { code: 'EEE', name: 'Electrical & Electronics Engineering' },
  { code: 'IT', name: 'Information Technology' },
  { code: 'MECH', name: 'Mechanical Engineering' },
  { code: 'CIVIL', name: 'Civil Engineering' },
];

export const SECTIONS: Section[] = ['A', 'B', 'C'];

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const PERIOD_SLOTS: string[] = [
  '09:00 - 09:50',
  '09:50 - 10:40',
  '10:55 - 11:45',
  '11:45 - 12:35',
  '13:30 - 14:20',
  '14:20 - 15:10',
  '15:10 - 16:00',
];

export interface PortalUser {
  regNo: string;
  name: string;
  role: UserRole;
  department: Department;
  section?: Section;
  year?: string;
  designation?: string;
}

export interface TimetableSlot {
  id: string;
  department: Department;
  section: Section;
  day: DayOfWeek;
  period: string;
  subjectCode: string;
  subjectName: string;
  facultyName: string;
  room: string;
  updatedBy: string;
  updatedAt: string;
}

export type AttendanceStatus = 'Present' | 'Absent';

export interface AttendanceRecord {
  id: string;
  regNo: string;
  studentName: string;
  department: Department;
  section: Section;
  date: string;
  subjectCode: string;
  subjectName: string;
  period: string;
  status: AttendanceStatus;
  markedBy: string;
  updatedAt: string;
}

export interface ExamMark {
  id: string;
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
  totalMarks: number;
  grade: 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'F';
  resultStatus: 'Pass' | 'Fail';
  publishedBy: string;
  publishedAt: string;
}

export type CertificateCategory =
  | 'Academic Memo'
  | 'Bonafide'
  | 'Internship'
  | 'Workshop'
  | 'Course Completion'
  | 'Merit';

export interface CertificateRecord {
  id: string;
  regNo: string;
  studentName: string;
  department: Department;
  section?: Section;
  title: string;
  category: CertificateCategory;
  issuer: string;
  issueDate: string;
  credentialId: string;
  fileName?: string;
  fileType?: string;
  fileDataUrl?: string;
  uploadedBy: string;
  createdAt: string;
}

export type PortalModule = 'timetable' | 'attendance' | 'marks' | 'certificates';
