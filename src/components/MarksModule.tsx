import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award } from 'lucide-react';
import {
  DEPARTMENTS,
  SECTIONS,
  type Department,
  type ExamMark,
  type PortalUser,
  type Section,
} from '../types/portal.ts';
import { apiRequest } from '../lib/api.ts';

interface MarksModuleProps {
  user: PortalUser;
}

const SEMESTERS = [
  'Semester V',
  'Semester IV',
  'Semester III',
  'Semester II',
  'Semester I',
];

const EXAM_TYPES = ['End Semester', 'Mid-Term I', 'Mid-Term II'];

const GRADE_POINTS: Record<ExamMark['grade'], number> = {
  O: 10,
  'A+': 9,
  A: 8,
  'B+': 7,
  B: 6,
  C: 5,
  F: 0,
};

export const MarksModule: React.FC<MarksModuleProps> = ({ user }) => {
  const [department, setDepartment] = useState<Department>(user.department);
  const [section, setSection] = useState<Section>(user.section || 'A');
  const [semester, setSemester] = useState<string>('Semester V');
  const [examType, setExamType] = useState<string>('End Semester');

  const [students, setStudents] = useState<PortalUser[]>([]);
  const [marks, setMarks] = useState<ExamMark[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selectedRegNo, setSelectedRegNo] = useState<string>('');
  const [subjectCode, setSubjectCode] = useState<string>('CS501');
  const [subjectName, setSubjectName] = useState<string>('Compiler Design');
  const [credits, setCredits] = useState<number>(3);
  const [internalMarks, setInternalMarks] = useState<number>(27);
  const [externalMarks, setExternalMarks] = useState<number>(60);

  const loadMarks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (user.role === 'admin') {
        const [rosterRes, marksRes] = await Promise.all([
          apiRequest<{ students: PortalUser[] }>(
            `/api/students?department=${encodeURIComponent(department)}&section=${encodeURIComponent(section)}`
          ),
          apiRequest<{ marks: ExamMark[] }>(
            `/api/marks?department=${encodeURIComponent(department)}&section=${encodeURIComponent(section)}&semester=${encodeURIComponent(semester)}&examType=${encodeURIComponent(examType)}`
          ),
        ]);
        setStudents(rosterRes.students);
        setMarks(marksRes.marks);
        if (
          rosterRes.students.length > 0 &&
          !rosterRes.students.some((s) => s.regNo === selectedRegNo)
        ) {
          setSelectedRegNo(rosterRes.students[0].regNo);
        }
      } else {
        const marksRes = await apiRequest<{ marks: ExamMark[] }>('/api/marks');
        setMarks(marksRes.marks);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load exam marks.');
    } finally {
      setLoading(false);
    }
  }, [user.role, department, section, semester, examType, selectedRegNo]);

  useEffect(() => {
    loadMarks();
  }, [loadMarks]);

  const previewTotal =
    Math.max(0, Math.min(30, Number(internalMarks) || 0)) +
    Math.max(0, Math.min(70, Number(externalMarks) || 0));

  const previewGrade = useMemo(() => {
    if (previewTotal >= 90) return 'O';
    if (previewTotal >= 80) return 'A+';
    if (previewTotal >= 70) return 'A';
    if (previewTotal >= 60) return 'B+';
    if (previewTotal >= 50) return 'B';
    if (previewTotal >= 40) return 'C';
    return 'F';
  }, [previewTotal]);

  const handlePublishMark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRegNo) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await apiRequest('/api/marks', {
        method: 'POST',
        body: JSON.stringify({
          regNo: selectedRegNo,
          semester,
          examType,
          subjectCode,
          subjectName,
          credits,
          internalMarks,
          externalMarks,
        }),
      });
      setFeedback(
        `Published ${subjectCode} result (${previewTotal}/100 · Grade ${previewGrade}) for ${selectedRegNo}.`
      );
      await loadMarks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish exam result.');
    } finally {
      setSaving(false);
    }
  };

  const studentFilteredMarks = useMemo(
    () =>
      marks.filter((m) => m.semester === semester && m.examType === examType),
    [marks, semester, examType]
  );

  const studentMetrics = useMemo(() => {
    const list = studentFilteredMarks;
    if (list.length === 0) {
      return { sgpa: '0.00', totalCredits: 0, avgScore: '0.0', passed: 0 };
    }
    let weighted = 0;
    let totalCredits = 0;
    let sumTotal = 0;
    let passed = 0;
    for (const m of list) {
      totalCredits += m.credits;
      weighted += m.credits * (GRADE_POINTS[m.grade] ?? 0);
      sumTotal += m.totalMarks;
      if (m.resultStatus === 'Pass') passed += 1;
    }
    return {
      sgpa: totalCredits > 0 ? (weighted / totalCredits).toFixed(2) : '0.00',
      totalCredits,
      avgScore: (sumTotal / list.length).toFixed(1),
      passed,
    };
  }, [studentFilteredMarks]);

  if (user.role === 'student') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
                <Award className="w-4 h-4" />
                <span>Examination Results &amp; Marks Memorandum</span>
              </div>
              <h2 className="text-xl font-bold text-[#0F172A] mt-1">
                {user.name} · {user.regNo}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {user.department} · Section {user.section || 'A'} · Official results published by
                Examination Cell.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="h-10 px-3 bg-white border border-slate-300 rounded-none text-sm font-medium"
                >
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Exam Type</label>
                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value)}
                  className="h-10 px-3 bg-white border border-slate-300 rounded-none text-sm font-medium"
                >
                  {EXAM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4">
              <p className="text-xs font-medium text-slate-500">Semester GPA</p>
              <p className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums mt-1">
                {studentMetrics.sgpa}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Credits</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                {studentMetrics.totalCredits}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-slate-500">Average Score</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
                {studentMetrics.avgScore}%
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-slate-500">Subjects Cleared</p>
              <p className="font-mono text-2xl font-bold text-[#15803D] tabular-nums mt-1">
                {studentMetrics.passed} / {studentFilteredMarks.length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 overflow-x-auto">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              {semester} · {examType} Marksheet
            </h3>
          </div>
          {loading ? (
            <div className="p-6 space-y-2">
              <div className="h-10 bg-slate-100 animate-pulse" />
              <div className="h-10 bg-slate-100 animate-pulse" />
            </div>
          ) : studentFilteredMarks.length === 0 ? (
            <div className="p-8 text-sm text-slate-500">
              No exam results have been published for {semester} ({examType}) yet.
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[#0B1F3A] text-white text-xs font-semibold">
                  <th className="px-5 py-3 border border-[#1E3A5F]">Subject Code</th>
                  <th className="px-5 py-3 border border-[#1E3A5F]">Subject Title</th>
                  <th className="px-5 py-3 border border-[#1E3A5F] text-right">Credits</th>
                  <th className="px-5 py-3 border border-[#1E3A5F] text-right">Internal (30)</th>
                  <th className="px-5 py-3 border border-[#1E3A5F] text-right">External (70)</th>
                  <th className="px-5 py-3 border border-[#1E3A5F] text-right">Total (100)</th>
                  <th className="px-5 py-3 border border-[#1E3A5F] text-center">Grade</th>
                  <th className="px-5 py-3 border border-[#1E3A5F] text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {studentFilteredMarks.map((mark) => (
                  <tr key={mark.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono font-semibold text-[#0B1F3A] border-r border-slate-100">
                      {mark.subjectCode}
                    </td>
                    <td className="px-5 py-3 text-slate-900 font-medium border-r border-slate-100">
                      {mark.subjectName}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums border-r border-slate-100">
                      {mark.credits}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums border-r border-slate-100">
                      {mark.internalMarks}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums border-r border-slate-100">
                      {mark.externalMarks}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold tabular-nums border-r border-slate-100">
                      {mark.totalMarks}
                    </td>
                    <td className="px-5 py-3 text-center font-mono font-bold text-[#0B1F3A] border-r border-slate-100">
                      {mark.grade}
                    </td>
                    <td className="px-5 py-3 text-right font-semibold">
                      <span
                        className={
                          mark.resultStatus === 'Pass' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }
                      >
                        {mark.resultStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 p-6">
        <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
          <Award className="w-4 h-4" />
          <span>Admin Exam Results Entry</span>
        </div>
        <h2 className="text-xl font-bold text-[#0F172A] mt-1">
          Publish Student Examination Marks
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Select a department, section, and student to enter or update internal and external marks.
        </p>

        <form onSubmit={handlePublishMark} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Exam Type</label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 pt-2 border-t border-slate-200">
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Student</label>
              <select
                value={selectedRegNo}
                onChange={(e) => setSelectedRegNo(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm font-mono"
              >
                {students.length === 0 ? (
                  <option value="">No students in section</option>
                ) : (
                  students.map((s) => (
                    <option key={s.regNo} value={s.regNo}>
                      {s.regNo} — {s.name}
                    </option>
                  ))
                )}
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

            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Subject Name</label>
              <input
                type="text"
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Credits</label>
              <input
                type="number"
                min={1}
                max={6}
                value={credits}
                onChange={(e) => setCredits(Number(e.target.value))}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Internal Marks (0–30)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={internalMarks}
                onChange={(e) => setInternalMarks(Number(e.target.value))}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                External Marks (0–70)
              </label>
              <input
                type="number"
                min={0}
                max={70}
                value={externalMarks}
                onChange={(e) => setExternalMarks(Number(e.target.value))}
                className="w-full h-10 px-3 bg-white border border-slate-300 rounded-none font-mono text-sm tabular-nums"
              />
            </div>

            <div className="h-10 px-4 bg-slate-50 border border-slate-200 flex items-center justify-between text-sm">
              <span className="text-slate-600">Calculated:</span>
              <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">
                {previewTotal}/100 · {previewGrade}
              </span>
            </div>

            <button
              type="submit"
              disabled={saving || !selectedRegNo}
              className="h-10 px-5 bg-[#0B1F3A] hover:bg-[#132E54] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Publishing...' : 'Publish Result'}
            </button>
          </div>

          {feedback && (
            <div className="p-3 border border-emerald-300 bg-emerald-50 text-emerald-900 text-sm">
              {feedback}
            </div>
          )}

          {error && (
            <div className="p-3 border border-red-300 bg-red-50 text-red-800 text-sm">{error}</div>
          )}
        </form>
      </div>

      {/* Published Ledger */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">
            Published Marks Ledger · {department} Section {section} · {semester} ({examType})
          </h3>
        </div>
        {loading ? (
          <div className="p-6 space-y-2">
            <div className="h-10 bg-slate-100 animate-pulse" />
          </div>
        ) : marks.length === 0 ? (
          <div className="p-8 text-sm text-slate-500">
            No results entered for this selection yet.
          </div>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Reg. No.</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Subject</th>
                <th className="px-5 py-3 text-right">Internal</th>
                <th className="px-5 py-3 text-right">External</th>
                <th className="px-5 py-3 text-right">Total</th>
                <th className="px-5 py-3 text-center">Grade</th>
                <th className="px-5 py-3 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {marks.map((mark) => (
                <tr key={mark.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-mono font-medium text-[#0B1F3A]">{mark.regNo}</td>
                  <td className="px-5 py-3 text-slate-900">{mark.studentName}</td>
                  <td className="px-5 py-3 text-slate-700">
                    <span className="font-mono text-xs text-[#B45309] mr-2">
                      {mark.subjectCode}
                    </span>
                    {mark.subjectName}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">
                    {mark.internalMarks}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums">
                    {mark.externalMarks}
                  </td>
                  <td className="px-5 py-3 text-right font-mono font-bold tabular-nums">
                    {mark.totalMarks}
                  </td>
                  <td className="px-5 py-3 text-center font-mono font-bold">{mark.grade}</td>
                  <td className="px-5 py-3 text-right font-semibold">
                    <span
                      className={
                        mark.resultStatus === 'Pass' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }
                    >
                      {mark.resultStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
