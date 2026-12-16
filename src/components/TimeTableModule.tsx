import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Edit3, Plus, Trash2, X } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  DEPARTMENTS,
  PERIOD_SLOTS,
  SECTIONS,
  type DayOfWeek,
  type Department,
  type PortalUser,
  type Section,
  type TimetableSlot,
} from '../types/portal.ts';
import { apiRequest } from '../lib/api.ts';

interface TimeTableModuleProps {
  user: PortalUser;
}

export const TimeTableModule: React.FC<TimeTableModuleProps> = ({ user }) => {
  const [department, setDepartment] = useState<Department>(user.department);
  const [section, setSection] = useState<Section>(user.section || 'A');
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editingCell, setEditingCell] = useState<{
    day: DayOfWeek;
    period: string;
    subjectCode: string;
    subjectName: string;
    facultyName: string;
    room: string;
    hasExisting: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchTimetable = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ slots: TimetableSlot[] }>(
        `/api/timetable?department=${encodeURIComponent(department)}&section=${encodeURIComponent(section)}`
      );
      setSlots(data.slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load timetable.');
    } finally {
      setLoading(false);
    }
  }, [department, section]);

  useEffect(() => {
    fetchTimetable();
  }, [fetchTimetable]);

  const getSlot = (day: DayOfWeek, period: string) =>
    slots.find((s) => s.day === day && s.period === period);

  const openEditor = (day: DayOfWeek, period: string) => {
    if (user.role !== 'admin') return;
    const existing = getSlot(day, period);
    setEditingCell({
      day,
      period,
      subjectCode: existing?.subjectCode || '',
      subjectName: existing?.subjectName || '',
      facultyName: existing?.facultyName || '',
      room: existing?.room || '',
      hasExisting: Boolean(existing),
    });
    setFeedback(null);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest<{ slot: TimetableSlot }>('/api/timetable', {
        method: 'PUT',
        body: JSON.stringify({
          department,
          section,
          day: editingCell.day,
          period: editingCell.period,
          subjectCode: editingCell.subjectCode,
          subjectName: editingCell.subjectName,
          facultyName: editingCell.facultyName,
          room: editingCell.room,
        }),
      });
      setEditingCell(null);
      setFeedback(`Assigned ${editingCell.day} (${editingCell.period}) for ${department} Section ${section}.`);
      await fetchTimetable();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update slot.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSlot = async () => {
    if (!editingCell) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest(
        `/api/timetable?department=${encodeURIComponent(department)}&section=${encodeURIComponent(section)}&day=${encodeURIComponent(editingCell.day)}&period=${encodeURIComponent(editingCell.period)}`,
        { method: 'DELETE' }
      );
      setEditingCell(null);
      setFeedback(`Cleared ${editingCell.day} (${editingCell.period}) slot.`);
      await fetchTimetable();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear slot.');
    } finally {
      setSaving(false);
    }
  };

  const activeDeptInfo = DEPARTMENTS.find((d) => d.code === department);
  const isOwnClass =
    user.role === 'student' &&
    user.department === department &&
    (user.section || 'A') === section;

  return (
    <div className="space-y-6">
      {/* Header & Controls Bar */}
      <div className="bg-white border border-slate-200 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
              <Calendar className="w-4 h-4" />
              <span>
                {user.role === 'admin'
                  ? 'Admin Schedule Assignment'
                  : isOwnClass
                    ? 'Your Assigned Class Schedule'
                    : 'Department Schedule Lookup'}
              </span>
            </div>
            <h2 className="text-xl font-bold text-[#0F172A] mt-1">
              {activeDeptInfo?.name} · Section {section}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {user.role === 'admin'
                ? 'Select any department and section, then click any rectangular period cell to assign or edit classes.'
                : 'Follow your department and section timetable assigned by college administration.'}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor="tt-dept"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Department
              </label>
              <select
                id="tt-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="h-10 px-3 bg-white border border-slate-300 rounded-none text-sm font-medium text-slate-900 focus:outline-none focus:border-[#0B1F3A]"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1">Section</span>
              <div className="inline-flex border border-slate-300 bg-slate-50">
                {SECTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setSection(sec)}
                    className={`h-10 px-4 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      section === sec
                        ? 'bg-[#0B1F3A] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Sec {sec}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {feedback && (
          <div className="mt-4 p-3 border border-emerald-300 bg-emerald-50 text-emerald-900 text-sm">
            {feedback}
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 border border-red-300 bg-red-50 text-red-800 text-sm">
            {error}
          </div>
        )}
      </div>

      {/* Rectangular Timetable Matrix */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        {loading ? (
          <div className="p-8 space-y-3">
            {DAYS_OF_WEEK.map((day) => (
              <div key={day} className="h-14 bg-slate-100 animate-pulse border border-slate-200" />
            ))}
          </div>
        ) : (
          <table className="w-full min-w-[1040px] border-collapse text-left">
            <thead>
              <tr className="bg-[#0B1F3A] text-white">
                <th className="w-32 px-4 py-3 text-xs font-semibold border border-[#1E3A5F]">
                  Day / Period
                </th>
                {PERIOD_SLOTS.map((period, idx) => (
                  <th
                    key={period}
                    className="px-3 py-3 text-xs font-semibold border border-[#1E3A5F] tabular-nums"
                  >
                    <div>Period {idx + 1}</div>
                    <div className="font-mono text-[11px] font-normal text-slate-300 mt-0.5">
                      {period}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS_OF_WEEK.map((day) => (
                <tr key={day} className="hover:bg-slate-50/70">
                  <th className="px-4 py-3 bg-slate-50 border border-slate-200 text-sm font-semibold text-[#0F172A] align-top">
                    {day}
                  </th>
                  {PERIOD_SLOTS.map((period) => {
                    const slot = getSlot(day, period);
                    const isEditable = user.role === 'admin';
                    return (
                      <td
                        key={`${day}-${period}`}
                        className="border border-slate-200 p-0 align-top min-w-[135px]"
                      >
                        {isEditable ? (
                          <button
                            type="button"
                            onClick={() => openEditor(day, period)}
                            className={`w-full h-full min-h-[88px] p-2.5 text-left transition-colors flex flex-col justify-between cursor-pointer ${
                              slot
                                ? 'bg-white hover:bg-amber-50/50'
                                : 'bg-slate-50/40 hover:bg-slate-100'
                            }`}
                          >
                            {slot ? (
                              <>
                                <div>
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-mono text-[11px] font-semibold text-[#B45309]">
                                      {slot.subjectCode}
                                    </span>
                                    <Edit3 className="w-3 h-3 text-slate-400 shrink-0" />
                                  </div>
                                  <div className="text-xs font-semibold text-slate-900 mt-1 leading-snug">
                                    {slot.subjectName}
                                  </div>
                                </div>
                                <div className="mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-600">
                                  <div className="truncate">{slot.facultyName}</div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    Room {slot.room}
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="h-full flex flex-col items-center justify-center text-slate-400 py-3">
                                <Plus className="w-4 h-4 mb-1" />
                                <span className="text-[11px] font-medium">Assign</span>
                              </div>
                            )}
                          </button>
                        ) : slot ? (
                          <div className="min-h-[88px] p-2.5 flex flex-col justify-between bg-white">
                            <div>
                              <span className="font-mono text-[11px] font-semibold text-[#B45309]">
                                {slot.subjectCode}
                              </span>
                              <div className="text-xs font-semibold text-slate-900 mt-1 leading-snug">
                                {slot.subjectName}
                              </div>
                            </div>
                            <div className="mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-600">
                              <div className="truncate">{slot.facultyName}</div>
                              <div className="font-mono text-[10px] text-slate-500">
                                Room {slot.room}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="min-h-[88px] p-2.5 flex items-center justify-center text-xs text-slate-400 bg-slate-50/40">
                            Free Period
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Admin Rectangular Slot Assignment Modal */}
      {editingCell && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 w-full max-w-lg p-6">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-medium text-[#B45309]">
                  {department} · Section {section}
                </p>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  Assign Period — {editingCell.day} ({editingCell.period})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                aria-label="Close slot editor"
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSlot} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Subject Code
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCell.subjectCode}
                    onChange={(e) =>
                      setEditingCell({ ...editingCell, subjectCode: e.target.value })
                    }
                    placeholder="e.g. CS501"
                    className="w-full h-10 px-3 border border-slate-300 rounded-none font-mono text-sm focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Room / Lab
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCell.room}
                    onChange={(e) => setEditingCell({ ...editingCell, room: e.target.value })}
                    placeholder="e.g. C-301"
                    className="w-full h-10 px-3 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Subject Name
                </label>
                <input
                  type="text"
                  required
                  value={editingCell.subjectName}
                  onChange={(e) =>
                    setEditingCell({ ...editingCell, subjectName: e.target.value })
                  }
                  placeholder="e.g. Compiler Design"
                  className="w-full h-10 px-3 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Faculty Name
                </label>
                <input
                  type="text"
                  required
                  value={editingCell.facultyName}
                  onChange={(e) =>
                    setEditingCell({ ...editingCell, facultyName: e.target.value })
                  }
                  placeholder="e.g. Dr. R. Srinivas"
                  className="w-full h-10 px-3 border border-slate-300 rounded-none text-sm focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                {editingCell.hasExisting ? (
                  <button
                    type="button"
                    onClick={handleClearSlot}
                    disabled={saving}
                    className="h-10 px-4 border border-red-300 text-red-700 hover:bg-red-50 text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Clear Slot</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCell(null)}
                    className="h-10 px-4 border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 px-5 bg-[#0B1F3A] hover:bg-[#132E54] text-white text-sm font-semibold cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Slot'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
