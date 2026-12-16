import React, { useState } from 'react';
import {
  Award,
  Calendar,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  LogOut,
} from 'lucide-react';
import type { PortalModule, PortalUser } from '../types/portal.ts';
import { TimeTableModule } from './TimeTableModule.tsx';
import { AttendanceModule } from './AttendanceModule.tsx';
import { MarksModule } from './MarksModule.tsx';
import { CertificatesModule } from './CertificatesModule.tsx';

interface PortalWorkspaceProps {
  user: PortalUser;
  onLogout: () => void;
}

const NEC_LOGO_URL = '/src/assets/images/nec_college_logo_1797407613986.jpg';

const MODULE_ITEMS: {
  id: PortalModule;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'timetable',
    label: 'Time Table',
    subtitle: 'Department & section schedules',
    icon: Calendar,
  },
  {
    id: 'attendance',
    label: 'Attendance',
    subtitle: 'Daily class register & logs',
    icon: ClipboardCheck,
  },
  {
    id: 'marks',
    label: 'Marks',
    subtitle: 'Exam results & grade memos',
    icon: Award,
  },
  {
    id: 'certificates',
    label: 'Certificates',
    subtitle: 'Verified document vault',
    icon: FileCheck2,
  },
];

export const PortalWorkspace: React.FC<PortalWorkspaceProps> = ({ user, onLogout }) => {
  const [activeModule, setActiveModule] = useState<PortalModule>('timetable');
  const [logoError, setLogoError] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar — Clean 3-Zone Institutional Header */}
      <header className="bg-[#0B1F3A] text-white border-b border-[#1E3A5F]">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <div className="w-9 h-9 bg-white p-0.5 shrink-0 flex items-center justify-center">
              {!logoError ? (
                <img
                  src={NEC_LOGO_URL}
                  alt="NEC Logo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <GraduationCap className="w-5 h-5 text-[#0B1F3A]" />
              )}
            </div>
            <span className="font-bold text-base tracking-tight">
              Narasaraopet Engineering College
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-200">
            {MODULE_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  activeModule === item.id
                    ? 'text-white border-[#F59E0B]'
                    : 'border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onLogout}
              className="h-9 px-4 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* College Banner + Four Rectangular Module Buttons */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-6 py-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 border border-slate-200 bg-white p-1 shrink-0 flex items-center justify-center">
                {!logoError ? (
                  <img
                    src={NEC_LOGO_URL}
                    alt="Narasaraopet Engineering College Seal"
                    referrerPolicy="no-referrer"
                    onError={() => setLogoError(true)}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <GraduationCap className="w-8 h-8 text-[#0B1F3A]" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
                  Narasaraopet Engineering College
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1">
                  <span className="font-semibold text-[#B45309]">
                    {user.role === 'admin' ? 'Administrator / Faculty' : 'Student Portal'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-medium text-slate-800">{user.regNo}</span>
                  <span aria-hidden="true">·</span>
                  <span>{user.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {user.department}
                    {user.section ? ` Section ${user.section}` : ''}
                    {user.designation ? ` (${user.designation})` : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Four Rectangular Action Buttons */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {MODULE_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(item.id)}
                  className={`text-left p-4 border rounded-none transition-colors flex items-center gap-4 cursor-pointer ${
                    isActive
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-white text-[#0F172A] border-slate-300 hover:border-[#0B1F3A] hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-11 h-11 flex items-center justify-center border shrink-0 ${
                      isActive
                        ? 'bg-white/10 border-white/20 text-[#FCD34D]'
                        : 'bg-slate-50 border-slate-200 text-[#0B1F3A]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold tracking-tight whitespace-nowrap">
                      {item.label}
                    </div>
                    <div
                      className={`text-xs mt-0.5 truncate ${
                        isActive ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {item.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Module Viewport */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8">
        {activeModule === 'timetable' && <TimeTableModule user={user} />}
        {activeModule === 'attendance' && <AttendanceModule user={user} />}
        {activeModule === 'marks' && <MarksModule user={user} />}
        {activeModule === 'certificates' && <CertificatesModule user={user} />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-xs text-slate-500">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Narasaraopet Engineering College · Kotappakonda Road, Narasaraopet</span>
          <span>Academic Management Portal</span>
        </div>
      </footer>
    </div>
  );
};
