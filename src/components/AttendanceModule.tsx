import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ClipboardCheck, X } from 'lucide-react';
import {
  DEPARTMENTS,
  PERIOD_SLOTS,
  SECTIONS,
  type AttendanceRecord,
  type AttendanceStatus,
  type Department,
  type PortalUser,
  type Section,
} from '../types/portal.ts';
import { apiRequest } from '../lib/api.ts';

interface AttendanceModuleProps {
  user: PortalUser;
}

export const AttendanceModule: React.FC<AttendanceModuleProps> = ({ user }) => {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [department, setDepartment] = useState<Department>(user.department);
  const [section, setSection] = useState<Section>(user.section || 'A');
  const [date, setDate] = useState<string>(todayStr);
  const [period, setPeriod] = useState<string>(PERIOD_SLOTS[0]);
  const [subjectCode, setSubjectCode] = useState<string>('CS501');
  const [subjectName, setSubjectName] = useState<string>('Compiler Design');

  const [students, setStudents] = useState<PortalUser[]>([]);
  const [rosterMarks, setRosterMarks] = useState<Record<string, AttendanceStatus>>({});
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (user.role === 'admin') {
        const [rosterRes, attRes] = await Promise.all([
          apiRequest<{ students: PortalUser[] }>(
            `/api/students?department=${encodeURIComponent(department)}&section=${encodeURIComponent(section)}`
          ),
          apiRequest<{ records: AttendanceRecord[] }>(
            `/api/attendance?department=${encodeURIComponent(department)}&section=${encodeURIComponent(section)}`
          ),
        ]);
        setStudents(rosterRes.students);
        setRecords(attRes.records);

        const nextStatus: Record<string, AttendanceStatus> = {};
        for (const student of rosterRes.students) {
          const existing = attRes.records.find(
            (r) => r.regNo === student.regNo && r.date === date && r.period === period
          );
          nextStatus[student.regNo] = existing ? existing.status : 'Present';
        }
        setRosterMarks(nextStatus);
      } else {
        const attRes = await apiRequest<{ records: AttendanceRecord[] }>('/api/attendance');
        setRecords(attRes.records);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance data.');
    } finally {
      setLoading(false);
    }
  }, [user.role, department, section, date, period]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleStatus = (regNo: string, status: AttendanceStatus) => {
    setRosterMarks((prev) => ({ ...prev, [regNo]: status }));
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = {};
    for (const s of students) {
      next[s.regNo] = status;
    }
    setRosterMarks(next);
  };

  const handleSubmitAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (students.length === 0) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await apiRequest('/api/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify({
          department,
          section,
          date,
          period,
          subjectCode,
          subjectName,
          entries: students.map((s) => ({
            regNo: s.regNo,
            studentName: s.name,
            status: rosterMarks[s.regNo] || 'Present',
          })),
        }),
      });
      setFeedback(
        `Saved attendance for ${students.length} students in ${department} Section ${section} on ${date}.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit attendance.');
    } finally {
      setSaving(false);
    }
  };

  const studentSummary = useMemo(() => {
    const total = records.length;
    const present = records.filter((r) => r.status === 'Present').length;
    const absent = total - present;
    const pct = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;

    const bySubject = new Map<
      string,
      { subjectCode: string; subjectName: string; present: number; total: number }
    >();
    for (const rec of records) {
      const curr = bySubject.get(rec.subjectCode) || {
        subjectCode: rec.subjectCode,
        subjectName: rec.subjectName,
        present: 0,
        total: 0,
      };
      curr.total += 1;
      if (rec.status === 'Present') curr.present += 1;
      bySubject.set(rec.subjectCode, curr);
    }

    return {
      total,
      present,
      absent,
      pct,
      subjects: Array.from(bySubject.values()),
    };
  }, [records]);

  if (user.role === 'student') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 p-6">
          <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
            <ClipboardCheck className="w-4 h-4" />
            <span>Student Attendance Register</span>
          </div>
          <h2 className="text-xl font-bold text-[#0F172A] mt-1">
            {user.name} · {user.regNo}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            {user.department} · Section {user.section || 'A'} · Minimum 75% required for semester
            examination eligibility.
          </p>

          <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4">
              <p className="text-xs font-medium text-slate-500">Overall Percentage</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                {studentSummary.pct}%
              </p>
              <p
                className={`text-xs font-medium mt-1 ${
                  studentSummary.pct >= 75 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {studentSummary.pct >= 75 ? 'Eligible for Exams' : 'Below 75% Threshold'}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-slate-500">Classes Attended</p>
              <p className="font-mono text-2xl font-bold text-[#15803D] tabular-nums mt-1">
                {studentSummary.present}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-slate-500">Classes Missed</p>
              <p className="font-mono text-2xl font-bold text-[#B91C1C] tabular-nums mt-1">
                {studentSummary.absent}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Conducted</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                {studentSummary.total}
              </p>
            </div>
          </div>
        </div>

        {/* Subject-wise Breakdown */}
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">Subject-Wise Attendance</h3>
          </div>
          {loading ? (
            <div className="p-6 space-y-2">
              <div className="h-10 bg-slate-100 animate-pulse" />
              <div className="h-10 bg-slate-100 animate-pulse" />
            </div>
          ) : studentSummary.subjects.length === 0 ? (
            <div className="p-8 text-sm text-slate-500">
              No attendance records have been posted yet.
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-6 py-3">Subject Code</th>
                  <th className="px-6 py-3">Subject Name</th>
                  <th className="px-6 py-3 text-right">Attended</th>
                  <th className="px-6 py-3 text-right">Conducted</th>
                  <th className="px-6 py-3 text-right">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {studentSummary.subjects.map((sub) => {
                  const pct = Math.round((sub.present / sub.total) * 1000) / 10;
                  return (
                    <tr key={sub.subjectCode} className="hover:bg-slate-50">
                      <td className="px-6 py-3 font-mono font-semibold text-[#0B1F3A]">
                        {sub.subjectCode}
                      </td>
                      <td className="px-6 py-3 text-slate-900">{sub.subjectName}</td>
                      <td className="px-6 py-3 text-right font-mono tabular-nums">{sub.present}</td>
                      <td className="px-6 py-3 text-right font-mono tabular-nums">{sub.total}</td>
                      <td
                        className={`px-6 py-3 text-right font-mono font-semibold tabular-nums ${
                          pct >= 75 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Session Log */}
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">Recent Session Log</h3>
          </div>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Period</th>
                <th className="px-6 py-3">Subject</th>
                <th className="px-6 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {records.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50">
                  <td className="px-6 py-3 font-mono tabular-nums text-slate-700">{rec.date}</td>
                  <td className="px-6 py-3 font-mono tabular-nums text-slate-600">{rec.period}</td>
                  <td className="px-6 py-3 text-slate-900">
                    <span className="font-mono text-xs text-[#B45309] mr-2">
                      {rec.subjectCode}
                    </span>
                    {rec.subjectName}
                  </td>
                  <td className="px-6 py-3 text-right font-semibold">
                    <span
                      className={
                        rec.status === 'Present' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }
                    >
                      {rec.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 p-6">
        <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
          <ClipboardCheck className="w-4 h-4" />
          <span>Admin Attendance Taking</span>
        </div>
        <h2 className="text-xl font-bold text-[#0F172A] mt-1">
          Take Class Attendance — {department} Section {section}
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Select department, section, date, and period, then mark each student Present or Absent.
        </p>

        <form onSubmit={handleSubmitAttendance} className="mt-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value as Section)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              >
                {SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    Section {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Period</label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-xs"
              >
                {PERIOD_SLOTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject Code</label>
              <input
                type="text"
                required
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject Name</label>
              <input
                type="text"
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              />
            </div>
          </div>

          {feedback && (
            <div className="p-3 border border-emerald-300 bg-emerald-50 text-emerald-900 text-sm">
              {feedback}
            </div>
          )}

          {error && (
            <div className="p-3 border border-red-300 bg-red-50 text-red-800 text-sm">{error}</div>
          )}

          {/* Student Roster */}
          <div className="border border-slate-200 overflow-x-auto">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700">
                Student Roster ({students.length} enrolled)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleMarkAll('Present')}
                  className="h-8 px-3 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkAll('Absent')}
                  className="h-8 px-3 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Mark All Absent
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-6 space-y-2">
                <div className="h-10 bg-slate-100 animate-pulse" />
                <div className="h-10 bg-slate-100 animate-pulse" />
              </div>
            ) : students.length === 0 ? (
              <div className="p-8 text-sm text-slate-500">
                No students enrolled in {department} Section {section} yet. Try CSE Section A, CSE
                Section B, or ECE Section A.
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-white">
                    <th className="px-4 py-2.5">Registration No.</th>
                    <th className="px-4 py-2.5">Student Name</th>
                    <th className="px-4 py-2.5">Year</th>
                    <th className="px-4 py-2.5 text-right">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {students.map((student) => {
                    const status = rosterMarks[student.regNo] || 'Present';
                    return (
                      <tr key={student.regNo} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-medium text-[#0B1F3A]">
                          {student.regNo}
                        </td>
                        <td className="px-4 py-3 text-slate-900 font-medium">{student.name}</td>
                        <td className="px-4 py-3 text-slate-500 text-xs">{student.year}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex border border-slate-300">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(student.regNo, 'Present')}
                              className={`h-8 px-3 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                status === 'Present'
                                  ? 'bg-[#15803D] text-white'
                                  : 'bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Present</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(student.regNo, 'Absent')}
                              className={`h-8 px-3 text-xs font-semibold inline-flex items-center gap-1 border-l border-slate-300 cursor-pointer ${
                                status === 'Absent'
                                  ? 'bg-[#B91C1C] text-white'
                                  : 'bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Absent</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || students.length === 0}
              className="h-11 px-6 bg-[#0B1F3A] hover:bg-[#132E54] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Submitting...' : 'Save Attendance Register'}
            </button>
          </div>
        </form>
      </div>

      {/* Recent Attendance Records */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            Recent Marked Records · {department} Section {section}
          </h3>
        </div>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="px-6 py-3">Date</th>
              <th className="px-6 py-3">Reg. No.</th>
              <th className="px-6 py-3">Student</th>
              <th className="px-6 py-3">Subject</th>
              <th className="px-6 py-3">Period</th>
              <th className="px-6 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {records.slice(0, 15).map((rec) => (
              <tr key={rec.id} className="hover:bg-slate-50">
                <td className="px-6 py-3 font-mono tabular-nums text-slate-600">{rec.date}</td>
                <td className="px-6 py-3 font-mono font-medium text-[#0B1F3A]">{rec.regNo}</td>
                <td className="px-6 py-3 text-slate-900">{rec.studentName}</td>
                <td className="px-6 py-3 text-slate-700">
                  {rec.subjectCode} · {rec.subjectName}
                </td>
                <td className="px-6 py-3 font-mono text-xs text-slate-500">{rec.period}</td>
                <td className="px-6 py-3 text-right font-semibold">
                  <span
                    className={rec.status === 'Present' ? 'text-[#15803D]' : 'text-[#B91C1C]'}
                  >
                    {rec.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
